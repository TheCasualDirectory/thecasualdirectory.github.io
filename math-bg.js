/* Living whiteboard: math writes itself by hand all over the background,
   each problem with its own sketch, then fades and something new appears.
   Purely decorative: no input, pointer-events off. */
(() => {
  'use strict';
  const cv = document.getElementById('mathbg');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FONT = '"Caveat","Segoe Print","Bradley Hand","Comic Sans MS",cursive';
  const INKS = ['#ece8dc', '#ece8dc', '#8fb4e8', '#e89a8f', '#9fd6a8', '#d9b96a'];
  const BASE_ALPHA = /[?&]sheet/.test(location.search) ? 0.95 : window.innerWidth < 600 ? 0.22 : 0.30;

  const R = (a, b) => a + Math.random() * (b - a);
  const RI = (a, b) => Math.floor(R(a, b + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  const sup = n => String(n).split('').map(d => SUP[d] ?? (d === '-' ? '⁻' : d)).join('');
  const num = n => (n < 0 ? '−' + -n : '' + n);
  const signed = n => (n < 0 ? ' − ' + -n : ' + ' + n);
  const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
  const coef = (c, v) => (c === 1 ? v : c === -1 ? '−' + v : num(c) + v);

  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /* ---------- hand-drawn strokes ---------- */
  function wob(pts, amt = 0.6) {
    const out = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 7));
      for (let k = 0; k < n; k++) out.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]);
    }
    out.push(pts[pts.length - 1]);
    let ox = 0, oy = 0;
    return out.map(([x, y]) => { ox = ox * 0.7 + R(-amt, amt); oy = oy * 0.7 + R(-amt, amt); return [x + ox, y + oy]; });
  }
  function arrow(x1, y1, x2, y2) {
    const a = Math.atan2(y2 - y1, x2 - x1), s = 6;
    return [
      [[x1, y1], [x2, y2]],
      [[x2 - s * Math.cos(a - 0.45), y2 - s * Math.sin(a - 0.45)], [x2, y2], [x2 - s * Math.cos(a + 0.45), y2 - s * Math.sin(a + 0.45)]],
    ];
  }
  function circlePts(cx, cy, r, a0 = R(0, 6.28), sweep = Math.PI * 2 + R(0.08, 0.25)) {
    const n = Math.max(16, Math.ceil(r * sweep / 6)), p = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + sweep * i / n, rr = r * (1 + R(-0.02, 0.02));
      p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]);
    }
    return p;
  }
  function dashed(x1, y1, x2, y2, dash = 5) {
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.floor(d / (dash * 2)), out = [];
    for (let i = 0; i < n; i++) {
      const u0 = (i * 2 * dash) / d, u1 = (i * 2 * dash + dash) / d;
      out.push([[x1 + (x2 - x1) * u0, y1 + (y2 - y1) * u0], [x1 + (x2 - x1) * u1, y1 + (y2 - y1) * u1]]);
    }
    return out;
  }
  const dot = (x, y) => circlePts(x, y, 2.2, 0, Math.PI * 2);

  /* A small graph of one or more functions on hand-drawn axes. */
  function graph(fs, o = {}) {
    const fw = R(115, 150), fh = fw * R(0.72, 0.9), X = o.X || 5, Y = o.Y || 6;
    const mx = x => (x + X) / (2 * X) * fw, my = y => fh / 2 - y / (2 * Y) * fh;
    const st = [...arrow(0, fh / 2, fw, fh / 2), ...arrow(fw / 2, fh, fw / 2, 0)];
    for (let i = -X + 1; i < X; i++) if (i && i % (o.tick || 1) === 0) st.push([[mx(i), fh / 2 - 2.5], [mx(i), fh / 2 + 2.5]]);
    for (const f of [].concat(fs)) {
      let cur = [];
      for (let i = 0; i <= 90; i++) {
        const x = -X + 2 * X * i / 90, y = f(x);
        if (isFinite(y) && Math.abs(y) <= Y) cur.push([mx(x), my(y)]);
        else { if (cur.length > 1) st.push(cur); cur = []; }
      }
      if (cur.length > 1) st.push(cur);
    }
    if (o.dots) for (const [x, y] of o.dots) st.push(dot(mx(x), my(y)));
    const f0 = [].concat(fs)[0];
    const anim = (A, k) => { // a point rides the curve back and forth, dropping guide lines to the axes
      const x = -X + 2 * X * (0.5 - 0.5 * Math.cos(k * 0.55)), y = f0(x);
      if (!isFinite(y) || Math.abs(y) > Y) return;
      const px = mx(x), py = my(y);
      A.dashed(px, py, px, fh / 2, 0.55); A.dashed(px, py, fw / 2, py, 0.55);
      A.fill(px, py, 2.8); A.ring(px, py, 5 + Math.sin(k * 5) * 1.2, 0.35);
    };
    return { w: fw, h: fh, strokes: st, anim, labels: [{ t: 'x', x: fw - 4, y: fh / 2 + 15 }, { t: 'y', x: fw / 2 + 6, y: 10 }] };
  }

  /* Diagonal hatching inside a rectangle (quick strokes, like shading with a marker). */
  function hatch(x, y, w, h, step = 6) {
    const out = [];
    for (let c = step; c < w + h; c += step) {
      const a = [x + Math.max(0, c - h), y + Math.min(h, c)], b = [x + Math.min(w, c), y + Math.max(0, c - w)];
      const s = [a, b]; s.q = true; out.push(s);
    }
    return out;
  }
  const quick = s => { s.q = true; return s; };
  const hide = s => { s.hide = true; return s; }; // drawn first, then handed over to the animation
  const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y + 1]];

  /* ---------- the problems (every one comes with its picture) ---------- */
  const GENS = [
    () => { // parabola in vertex form
      const a = pick([1, -1, 2, -2]), h = RI(-3, 3), k = RI(-3, 3);
      const inner = h === 0 ? 'x' : `(x${signed(-h)})`;
      return {
        lines: [`f(x) = ${coef(a, inner)}²${k ? signed(k) : ''}`, `vertex (${num(h)}, ${num(k)})`, a > 0 ? 'opens up' : 'opens down'],
        fig: () => {
          const g = graph(x => a * (x - h) ** 2 + k, { dots: [[h, k]] });
          const mx = x => (x + 5) / 10 * g.w, my = y => g.h / 2 - y / 12 * g.h;
          g.strokes.push(...dashed(mx(h), 2, mx(h), g.h - 2, 4));
          g.labels.push({ t: `(${num(h)},${num(k)})`, x: mx(h) + 5, y: my(k) + (a > 0 ? 16 : -6) });
          return g;
        },
      };
    },
    () => { // sine wave with amplitude and period marked
      const A = RI(1, 3), B = pick([1, 2, 0.5]);
      const per = B === 1 ? '2π' : B === 2 ? 'π' : '4π';
      return {
        lines: [`y = ${A === 1 ? '' : A}sin(${B === 0.5 ? '½' : B === 1 ? '' : B}x)`, `amplitude = ${A}`, `period = ${per}`],
        fig: () => {
          const X = 7, Y = 4, g = graph(x => A * Math.sin(B * x), { X, Y, tick: 2 });
          const mx = x => (x + X) / (2 * X) * g.w, my = y => g.h / 2 - y / (2 * Y) * g.h;
          const xp = Math.PI / 2 / B; // first peak
          g.strokes.push(...arrow(mx(xp) + 8, g.h / 2, mx(xp) + 8, my(A) + 2));
          g.labels.push({ t: String(A), x: mx(xp) + 12, y: (g.h / 2 + my(A)) / 2 + 5 });
          return g;
        },
      };
    },
    () => { // Pythagoras with the squares on each side
      const [a, b, c] = pick([[3, 4, 5], [5, 12, 13], [6, 8, 10], [8, 15, 17], [9, 12, 15]]);
      return {
        lines: [`a² + b² = c²`, `${a}² + ${b}² = c²`, `${a * a} + ${b * b} = ${c * c}`, `c = ${c}`],
        fig: () => {
          const s = R(40, 48) / Math.max(a, b), A = a * s, B = b * s, ox = A, oy = A + B;
          const P1 = [ox, oy - A], P2 = [ox + B, oy], P3 = [P2[0] + A, P2[1] - B], P4 = [P1[0] + A, P1[1] - B];
          return {
            w: A + B + A, h: oy + B,
            strokes: [[[ox, oy], P2, P1, [ox, oy]], [[ox + 7, oy], [ox + 7, oy - 7], [ox, oy - 7]],
              rect(ox - A, oy - A, A, A), rect(ox, oy, B, B), [P1, P4, P3, P2]],
            labels: [{ t: `${a * a}`, x: ox - A / 2 - 8, y: oy - A / 2 + 5 }, { t: `${b * b}`, x: ox + B / 2 - 9, y: oy + B / 2 + 5 },
              { t: `${c * c}`, x: (P1[0] + P3[0]) / 2 - 9, y: (P1[1] + P3[1]) / 2 + 5 }],
          };
        },
      };
    },
    () => { // area of a circle: radius plus the area shaded
      const r = RI(2, 9);
      return {
        lines: [`A = πr²`, `= π(${r})²`, `= ${r * r}π`, `≈ ${(Math.PI * r * r).toFixed(1)}`],
        fig: () => {
          const rr = R(40, 52), c = rr + 4, a = R(-0.8, 0.3), st = [circlePts(c, c, rr)];
          for (let k = -rr + 7; k < rr; k += 7) { const hw = Math.sqrt(rr * rr - k * k) - 3; if (hw > 2) st.push(quick([[c - hw, c + k], [c + hw, c + k]])); }
          st.push(hide([[c, c], [c + rr * Math.cos(a), c + rr * Math.sin(a)]]), dot(c, c));
          const anim = (A, k) => { const b = a + k * 0.9; A.line(c, c, c + rr * Math.cos(b), c + rr * Math.sin(b)); A.arc(c, c, rr, b - 1.1, b, 0.9); A.fill(c + rr * Math.cos(b), c + rr * Math.sin(b), 2.6); };
          return { w: 2 * c, h: 2 * c, strokes: st, anim, labels: [{ t: `r = ${r}`, x: c + rr * 0.5 * Math.cos(a) - 6, y: c + rr * 0.5 * Math.sin(a) - 8 }] };
        },
      };
    },
    () => { // power rule + tangent line, slope triangle
      const n = RI(2, 5), c = RI(1, 4), x0 = pick([1, 1.5]);
      const d = c * n, e = n - 1;
      return {
        lines: [`d/dx (${c === 1 ? '' : c}x${sup(n)})`, `= ${d}x${e === 1 ? '' : sup(e)}`, 'slope of the tangent'],
        fig: () => {
          const X = 3, Y = 5, g = graph(x => x * x, { X, Y });
          const mx = x => (x + X) / (2 * X) * g.w, my = y => g.h / 2 - y / (2 * Y) * g.h;
          const x1 = x0 - 1, y1 = x0 * x0 - 2 * x0;
          g.strokes.push(hide([[mx(x0 - 1.6), my(x0 * x0 - 3.2 * x0)], [mx(x0 + 1.6), my(x0 * x0 + 3.2 * x0)]]), hide(dot(mx(x0), my(x0 * x0))));
          g.strokes.push(...dashed(mx(x1), my(y1), mx(x0), my(y1), 3).map(hide), ...dashed(mx(x0), my(y1), mx(x0), my(x0 * x0), 3).map(hide));
          g.anim = (A, k) => {
            const u = -1.9 * Math.cos(k * 0.5), yu = u * u, m = 2 * u, pts = [];
            for (const t of [-1.3, 1.3]) pts.push([mx(u + t), my(yu + m * t)]);
            A.line(pts[0][0], pts[0][1], pts[1][0], pts[1][1]);
            A.dashed(mx(u), my(yu), mx(u + 1), my(yu), 0.6); A.dashed(mx(u + 1), my(yu), mx(u + 1), my(yu + m), 0.6);
            A.fill(mx(u), my(yu), 2.8); A.text(`slope ${m >= 0 ? '' : '−'}${Math.abs(m).toFixed(1)}`, 4, g.h - 4, 0.9);
          };
          g.labels.push({ t: 'rise', x: mx(x0) + 4, y: (my(y1) + my(x0 * x0)) / 2 + 4 }, { t: 'run', x: mx(x1), y: my(y1) + 14 });
          return g;
        },
      };
    },
    () => { // straight line with a slope triangle
      const m = pick([-2, -1, 1, 2, 0.5]), b = RI(-2, 2);
      const ms = m === 0.5 ? '½' : m === 1 ? '' : m === -1 ? '−' : num(m);
      return {
        lines: [`y = ${ms}x${b ? signed(b) : ''}`, `slope = ${m === 0.5 ? '1/2' : num(m)}`, `y-int (0, ${num(b)})`],
        fig: () => {
          const X = 5, Y = 6, g = graph(x => m * x + b, { dots: [[0, b]] });
          const mx = x => (x + X) / (2 * X) * g.w, my = y => g.h / 2 - y / (2 * Y) * g.h;
          const run = m === 0.5 ? 2 : 1;
          g.strokes.push([[mx(0), my(b)], [mx(run), my(b)], [mx(run), my(b + m * run)]]);
          g.labels.push({ t: String(run), x: mx(run / 2) - 3, y: my(b) + (m > 0 ? 13 : -5) }, { t: num(m * run), x: mx(run) + 4, y: my(b + m * run / 2) + 4 });
          return g;
        },
      };
    },
    () => { // definite integral as area
      const a = RI(2, 6);
      return {
        lines: [`∫₀${sup(a)} x dx`, `= x²/2 |₀${sup(a)}`, `= ${a * a / 2}`],
        fig: () => {
          const fw = R(110, 135), fh = fw * 0.85, X0 = -0.6, X1 = a + 1;
          const mx = x => (x - X0) / (X1 - X0) * fw, my = y => fh - (y - X0) / (X1 - X0) * fh;
          const st = [...arrow(0, my(0), fw, my(0)), ...arrow(mx(0), fh, mx(0), 0), [[mx(0), my(0)], [mx(X1 - 0.2), my(X1 - 0.2)]], [[mx(a), my(0)], [mx(a), my(a)]]];
          for (let x = 0.3; x < a; x += 0.3) st.push(quick([[mx(x), my(0)], [mx(x), my(x)]]));
          return { w: fw, h: fh, strokes: st, labels: [{ t: String(a), x: mx(a) - 3, y: my(0) + 16 }, { t: `${a * a / 2}`, x: mx(a * 0.62), y: my(a * 0.2) }] };
        },
      };
    },
    () => { // unit circle trig with the sin and cos legs
      const [th, s, c] = pick([[30, '1/2', '√3/2'], [45, '√2/2', '√2/2'], [60, '√3/2', '1/2']]);
      return {
        lines: [`sin ${th}° = ${s}`, `cos ${th}° = ${c}`, `sin² + cos² = 1`],
        fig: () => {
          const r = R(46, 56), C = r + 12, a = -th * Math.PI / 180, px = C + r * Math.cos(a), py = C + r * Math.sin(a);
          return {
            w: 2 * C + 20, h: 2 * C,
            strokes: [...arrow(2, C, 2 * C, C), ...arrow(C, 2 * C - 2, C, 0), circlePts(C, C, r), hide([[C, C], [px, py]]), hide([[px, py], [px, C]]), hide(dot(px, py)), circlePts(C, C, 14, 0, a)],
            anim: (A, k) => {
              const b = a - k * 0.7, qx = C + r * Math.cos(b), qy = C + r * Math.sin(b);
              A.line(C, C, qx, qy); A.line(qx, qy, qx, C, 0.9, SUN); A.line(C, C, qx, C, 0.9, '#8fb4e8'); A.fill(qx, qy, 2.8);
              A.text(`sin ${(-Math.sin(b)).toFixed(2)}`, 2, 12, 0.75, SUN); A.text(`cos ${Math.cos(b).toFixed(2)}`, 2, 2 * C - 2, 0.75, '#8fb4e8');
            },
            labels: [{ t: 'θ', x: C + 17, y: C - 4 }, { t: 'sin', x: px + 4, y: (py + C) / 2 + 4 }, { t: 'cos', x: (C + px) / 2 - 10, y: C + 15 }, { t: '1', x: (C + px) / 2 - 10, y: (C + py) / 2 - 4 }],
          };
        },
      };
    },
    () => { // two-digit multiplication with an area model
      const a = RI(1, 8) * 10 + RI(1, 9), b = RI(1, 4) * 10 + RI(1, 9);
      const a1 = a - a % 10, a0 = a % 10, b1 = b - b % 10, b0 = b % 10;
      return {
        lines: [`${a} × ${b}`, `= ${a1 * b1} + ${a1 * b0} + ${a0 * b1} + ${a0 * b0}`, `= ${a * b}`],
        fig: () => {
          const fw = 130, fh = 95, wx = fw * Math.max(0.3, a0 / a), hy = fh * Math.max(0.3, b0 / b), L = 22, T = 16;
          const X1 = L + fw - wx, Y1 = T + fh - hy;
          return {
            w: L + fw + 4, h: T + fh + 4,
            strokes: [rect(L, T, fw, fh), [[X1, T], [X1, T + fh]], [[L, Y1], [L + fw, Y1]]],
            labels: [{ t: `${a1}`, x: L + (X1 - L) / 2 - 6, y: T - 4 }, { t: `${a0}`, x: X1 + wx / 2 - 3, y: T - 4 },
              { t: `${b1}`, x: 0, y: T + (Y1 - T) / 2 + 5 }, { t: `${b0}`, x: 6, y: Y1 + hy / 2 + 5 },
              { t: `${a1 * b1}`, x: L + (X1 - L) / 2 - 12, y: T + (Y1 - T) / 2 + 5 }, { t: `${a0 * b1}`, x: X1 + 3, y: T + (Y1 - T) / 2 + 5 },
              { t: `${a1 * b0}`, x: L + (X1 - L) / 2 - 10, y: Y1 + hy / 2 + 5 }, { t: `${a0 * b0}`, x: X1 + 3, y: Y1 + hy / 2 + 5 }],
          };
        },
      };
    },
    () => { // adding fractions with bar models
      let a, b, c, d, p, q, g;
      do { b = RI(2, 6); d = RI(2, 6); a = RI(1, b - 1); c = RI(1, d - 1); p = a * d + c * b; q = b * d; g = gcd(p, q); } while (p > q || q / g > 12 || b === d && false);
      const lines = [`${a}/${b} + ${c}/${d}`, `= ${p}/${q}`];
      if (g > 1) lines.push(`= ${p / g}/${q / g}`);
      return {
        lines,
        fig: () => {
          const bw = 120, bh = 16, st = [], lab = [], bars = [[a, b], [c, d], [p / g, q / g]];
          bars.forEach(([n, m], i) => {
            const y = i * (bh + 14) + (i === 2 ? 8 : 0), cw = bw / m;
            st.push(rect(0, y, bw, bh));
            for (let k = 1; k < m; k++) st.push([[k * cw, y], [k * cw, y + bh]]);
            st.push(...hatch(0, y, n * cw, bh, 5));
            lab.push({ t: `${n}/${m}`, x: bw + 8, y: y + bh - 2 });
          });
          st.push([[0, 2 * (bh + 14) - 2], [bw, 2 * (bh + 14) - 2]]);
          lab.splice(1, 0, { t: '+', x: -14, y: bh + 14 + bh - 2 });
          return { w: bw + 40, h: 3 * (bh + 14) + 8, strokes: st, labels: lab };
        },
      };
    },
    () => { // solve a linear equation on a balance scale
      const x = RI(1, 9), a = RI(2, 5), b = pick([1, 2, 3, 4, 5, 6, 7]);
      return {
        lines: [`${a}x + ${b} = ${a * x + b}`, `${a}x = ${a * x}`, `x = ${x}`],
        fig: () => {
          const w = 150, cx = w / 2, by = 22, pan = 22;
          const panAt = px => [[[px, by], [px - pan, by + 34]], [[px, by], [px + pan, by + 34]], [[px - pan - 4, by + 34], [px + pan + 4, by + 34]]];
          return {
            w, h: 92,
            strokes: [[[cx, by - 6], [cx - 14, 88], [cx + 14, 88], [cx, by - 6]], [[10, by], [w - 10, by]], ...panAt(30), ...panAt(w - 30)],
            labels: [{ t: `${a}x+${b}`, x: 30 - 20, y: by + 30 }, { t: `${a * x + b}`, x: w - 30 - 9, y: by + 30 }],
          };
        },
      };
    },
    () => { // Gauss sum: two staircases make a rectangle
      const n = pick([10, 20, 50, 100]);
      return {
        lines: [`1 + 2 + … + ${n}`, `= n(n+1)/2`, `= ${n * (n + 1) / 2}`],
        fig: () => {
          const k = 5, s = 17, st = [], lab = [];
          for (let i = 0; i < k; i++) for (let j = 0; j <= i; j++) st.push(rect(j * s, (k - 1 - i) * s + 0, s, s));
          for (let i = 0; i < k; i++) st.push(...dashed((i + 1) * s, (k - 1 - i) * s, (k + 1) * s, (k - 1 - i) * s, 3));
          st.push(...dashed((k + 1) * s, 0, (k + 1) * s, k * s, 3));
          lab.push({ t: 'n', x: -12, y: k * s / 2 + 5 }, { t: 'n+1', x: (k + 1) * s / 2 - 10, y: k * s + 16 });
          return { w: (k + 1) * s + 6, h: k * s + 20, strokes: st, labels: lab };
        },
      };
    },
    () => { // powers of two as a doubling tree
      const k = RI(5, 12);
      return {
        lines: [`2${sup(k)} = ${2 ** k}`, 'doubles every step'],
        fig: () => {
          const levels = 4, w = 150, gap = 26, st = [], lab = [];
          for (let L = 0; L < levels; L++) {
            const n = 2 ** L, y = 6 + L * gap;
            for (let i = 0; i < n; i++) {
              const x = w * (i + 0.5) / n;
              st.push(dot(x, y));
              if (L < levels - 1) for (const s of [-1, 1]) { const nx = w * (2 * i + (s < 0 ? 0.5 : 1.5)) / (2 * n); st.push(quick([[x, y + 3], [nx, y + gap - 3]])); }
            }
            lab.push({ t: `${n}`, x: w + 8, y: y + 5 });
          }
          return { w: w + 26, h: levels * gap, strokes: st, labels: lab };
        },
      };
    },
    () => { // prime factorization as a factor tree
      const n = pick([60, 72, 84, 90, 96, 120, 126, 150, 180, 210]);
      const f = []; let m = n;
      for (let p = 2; m > 1; p++) { let e = 0; while (m % p === 0) { m /= p; e++; } if (e) f.push(p + (e > 1 ? sup(e) : '')); }
      return {
        lines: [`${n} = ${f.join('·')}`],
        fig: () => {
          const st = [], lab = [], dx = 22, dy = 26;
          let v = n, x = 14, y = 12, p = 2;
          lab.push({ t: String(v), x: x - 6, y });
          while (v > 1) {
            while (v % p) p++;
            const r = v / p;
            if (r === 1) break;
            st.push([[x - 2, y + 4], [x - dx + 4, y + dy - 12]], [[x + 6, y + 4], [x + dx - 2, y + dy - 12]]);
            lab.push({ t: String(p), x: x - dx - 2, y: y + dy });
            st.push(circlePts(x - dx + 2, y + dy - 5, 10));
            lab.push({ t: String(r), x: x + dx - 4, y: y + dy });
            v = r; x += dx; y += dy;
          }
          st.push(circlePts(x + 2, y - 5, 10));
          return { w: x + 30, h: y + 12, strokes: st, labels: lab };
        },
      };
    },
    () => { // quadratic formula with the two roots on a parabola
      const r1 = RI(-4, -1), r2 = RI(1, 4);
      return {
        lines: [`x = (−b ± √(b² − 4ac)) / 2a`, `roots: ${r1} and ${r2}`],
        fig: () => {
          const mid = (r1 + r2) / 2, g = graph(x => 0.5 * (x - r1) * (x - r2), { dots: [[r1, 0], [r2, 0]] });
          const mx = x => (x + 5) / 10 * g.w;
          g.labels.push({ t: `x₁`, x: mx(r1) - 8, y: g.h / 2 - 7 }, { t: `x₂`, x: mx(r2) + 2, y: g.h / 2 - 7 });
          g.strokes.push(...dashed(mx(mid), 4, mx(mid), g.h - 4, 4));
          return g;
        },
      };
    },
    () => ({ // Euler: a half-turn on the unit circle
      lines: [`e^(iπ) + 1 = 0`, `half a turn lands on −1`],
      fig: () => {
        const r = 46, C = r + 14, st = [...arrow(2, C, 2 * C, C), ...arrow(C, 2 * C - 2, C, 0), quick(circlePts(C, C, r, 0, Math.PI * 2))];
        const arc = circlePts(C, C, r + 6, -0.05, -Math.PI + 0.12);
        st.push(arc, ...arrow(arc[arc.length - 2][0], arc[arc.length - 2][1], arc[arc.length - 1][0], arc[arc.length - 1][1]).slice(1), dot(C + r, C), dot(C - r, C));
        return { w: 2 * C, h: 2 * C, strokes: st, labels: [{ t: '1', x: C + r + 3, y: C + 15 }, { t: '−1', x: C - r - 14, y: C + 15 }, { t: 'i', x: C + 5, y: C - r - 2 }, { t: 'π', x: C + 8, y: C - r - 12 }] };
      },
    }),
    () => ({ // (a+b)² as a split square
      lines: [`(a + b)² = a² + 2ab + b²`],
      fig: () => {
        const A = R(52, 64), B = R(28, 36), L = 12, T = 14;
        return {
          w: L + A + B + 4, h: T + A + B + 4,
          strokes: [rect(L, T, A + B, A + B), [[L + A, T], [L + A, T + A + B]], [[L, T + A], [L + A + B, T + A]], ...hatch(L + A, T + A, B, B, 6)],
          labels: [{ t: 'a²', x: L + A / 2 - 7, y: T + A / 2 + 6 }, { t: 'ab', x: L + A + B / 2 - 8, y: T + A / 2 + 6 }, { t: 'ab', x: L + A / 2 - 8, y: T + A + B / 2 + 6 },
            { t: 'b²', x: L + A + B / 2 - 7, y: T + A + B / 2 + 6 }, { t: 'a', x: L + A / 2 - 3, y: T - 3 }, { t: 'b', x: L + A + B / 2 - 3, y: T - 3 }, { t: 'a', x: 0, y: T + A / 2 + 5 }, { t: 'b', x: 0, y: T + A + B / 2 + 5 }],
        };
      },
    }),
    () => ({ // sin x / x heading to 1
      lines: [`lim x→0  sin x / x = 1`],
      fig: () => {
        const X = 10, Y = 1.5, g = graph(x => (Math.abs(x) < 1e-6 ? NaN : Math.sin(x) / x), { X, Y, tick: 3 });
        const mx = x => (x + X) / (2 * X) * g.w, my = y => g.h / 2 - y / (2 * Y) * g.h;
        g.strokes.push(circlePts(mx(0), my(1), 3, 0, Math.PI * 2), ...dashed(0, my(1), g.w, my(1), 4));
        g.labels.push({ t: '1', x: mx(0) - 12, y: my(1) - 4 });
        return g;
      },
    }),
    () => { // square root as the side of a square
      const n = RI(4, 10);
      return {
        lines: [`√${n * n} = ${n}`, `${n * n} squares → side ${n}`],
        fig: () => {
          const s = Math.min(11, 96 / n), S = s * n, st = [rect(0, 0, S, S)];
          for (let i = 1; i < n; i++) st.push(quick([[i * s, 0], [i * s, S]]), quick([[0, i * s], [S, i * s]]));
          return { w: S + 20, h: S + 18, strokes: st, labels: [{ t: String(n), x: S / 2 - 4, y: S + 15 }, { t: String(n), x: S + 5, y: S / 2 + 5 }] };
        },
      };
    },
    () => { // triangle area as half of a rectangle
      const b = RI(3, 12), h = RI(2, 10) * 2;
      return {
        lines: [`A = ½bh`, `= ½(${b})(${h})`, `= ${b * h / 2}`],
        fig: () => {
          const W2 = 120, H2 = 80, apex = R(0.25, 0.75) * W2;
          return {
            w: W2 + 20, h: H2 + 18,
            strokes: [...dashed(0, 0, W2, 0, 4), ...dashed(0, 0, 0, H2, 4), ...dashed(W2, 0, W2, H2, 4), [[0, H2], [W2, H2], [apex, 0], [0, H2]], ...dashed(apex, 0, apex, H2, 3)],
            labels: [{ t: `b = ${b}`, x: W2 / 2 - 14, y: H2 + 16 }, { t: `h = ${h}`, x: apex + 4, y: H2 / 2 + 5 }],
          };
        },
      };
    },
  ];

  /* ---------- 3D wireframes (polylines of vertex indices) ---------- */
  function ring(v, y, r, n, a0 = 0) { const s = v.length, p = []; for (let i = 0; i < n; i++) { const a = a0 + i / n * Math.PI * 2; v.push([r * Math.cos(a), y, r * Math.sin(a)]); p.push(s + i); } p.push(s); return p; }
  const MESH = {
    cube() { const v = [], P = []; for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) v.push([x * .8, y * .8, z * .8]);
      for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) { const d = (i ^ j); if (d === 1 || d === 2 || d === 4) P.push([i, j]); } return { v, P }; },
    pyramid() { const v = [[-.9, -.75, -.9], [.9, -.75, -.9], [.9, -.75, .9], [-.9, -.75, .9], [0, 1, 0]]; return { v, P: [[0, 1, 2, 3, 0], [0, 4], [1, 4], [2, 4], [3, 4]] }; },
    tetra() { const v = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(p => p.map(c => c * .7)); return { v, P: [[0, 1, 2, 0], [0, 3], [1, 3], [2, 3]] }; },
    octa() { const v = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; return { v, P: [[0, 4, 1, 5, 0], [2, 0, 3], [2, 4, 3], [2, 1, 3], [2, 5, 3]] }; },
    sphere() { const v = [], P = [];
      for (const y of [-.55, 0, .55]) P.push(ring(v, y, Math.sqrt(1 - y * y), 20));
      for (const a of [0, Math.PI / 3, 2 * Math.PI / 3]) { const s = v.length, p = []; for (let i = 0; i < 20; i++) { const t = i / 20 * Math.PI * 2; v.push([Math.cos(t) * Math.cos(a), Math.sin(t), Math.cos(t) * Math.sin(a)]); p.push(s + i); } p.push(s); P.push(p); }
      return { v, P }; },
    cylinder() { const v = [], top = ring(v, .9, .75, 20), bot = ring(v, -.9, .75, 20), P = [top, bot];
      for (let i = 0; i < 20; i += 5) P.push([top[i], bot[i]]); return { v, P }; },
    cone() { const v = [], base = ring(v, -.8, .9, 20); v.push([0, 1.1, 0]); const ap = v.length - 1, P = [base];
      for (let i = 0; i < 20; i += 4) P.push([base[i], ap]); return { v, P }; },
    torus() { const v = [], P = [], Rr = .72, rr = .28;
      for (const u of [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2]) P.push(ring(v, rr * Math.sin(u), Rr + rr * Math.cos(u), 22));
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, s = v.length, p = [];
        for (let i = 0; i < 10; i++) { const u = i / 10 * Math.PI * 2, rad = Rr + rr * Math.cos(u); v.push([rad * Math.cos(a), rr * Math.sin(u), rad * Math.sin(a)]); p.push(s + i); }
        p.push(s); P.push(p); }
      return { v, P }; },
  };

  const GENS3D = [
    () => { const s = RI(2, 6); return { lines: [`V = s³`, `= ${s}³ = ${s ** 3}`, `SA = 6s² = ${6 * s * s}`], mesh: 'cube' }; },
    () => { const r = RI(2, 5), h = RI(2, 9); return { lines: [`V = πr²h`, `= π(${r})²(${h})`, `= ${r * r * h}π`], mesh: 'cylinder' }; },
    () => { const r = RI(2, 5), h = RI(1, 4) * 3; return { lines: [`V = ⅓πr²h`, `= ⅓π(${r})²(${h})`, `= ${r * r * h / 3}π`], mesh: 'cone' }; },
    () => { const r = pick([3, 6]); return { lines: [`V = 4/3 πr³`, `= ${4 * r ** 3 / 3}π`, `SA = 4πr² = ${4 * r * r}π`], mesh: 'sphere' }; },
    () => { const s = RI(2, 8), h = RI(1, 4) * 3; return { lines: [`V = ⅓ s²h`, `= ⅓(${s * s})(${h})`, `= ${s * s * h / 3}`], mesh: 'pyramid' }; },
    () => { const R2 = RI(3, 6), r = RI(1, 2); return { lines: [`torus`, `V = 2π²Rr²`, `= ${2 * R2 * r * r}π²`], mesh: 'torus' }; },
    () => { const [m, a, b, c] = pick([['tetra', 4, 6, 4], ['octa', 6, 12, 8], ['cube', 8, 12, 6]]); return { lines: [`V − E + F = 2`, `${a} − ${b} + ${c} = 2`], mesh: m }; },
  ];
  GENS.push(...GENS3D);

  /* ---------- drawing helpers for science sketches ---------- */
  const SUB = '₀₁₂₃₄₅₆₇₈₉';
  const sub = n => String(n).split('').map(d => SUB[d] ?? d).join('');
  const nice = x => String(+x.toFixed(2));
  function sci(x, p = 2) { const e = Math.floor(Math.log10(Math.abs(x))); return `${(x / 10 ** e).toFixed(p)} × 10${sup(e)}`; }
  function waveAlong(x0, y0, x1, y1, amp, cycles, n = 70) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, p = [];
    for (let i = 0; i <= n; i++) { const u = i / n, o = amp * Math.sin(u * cycles * 2 * Math.PI); p.push([x0 + dx * u - uy * o, y0 + dy * u + ux * o]); }
    return p;
  }
  const wavyArrow = (x0, y0, x1, y1, amp = 4, cyc = 4) => [waveAlong(x0, y0, x1, y1, amp, cyc), arrow(x0, y0, x1, y1)[1]];
  const dbl = (x0, y0, x1, y1) => { const a = arrow(x0, y0, x1, y1); return [a[0], a[1], arrow(x1, y1, x0, y0)[1]]; };
  function ground(x0, x1, y, up = false) { const st = [[[x0, y], [x1, y]]]; for (let x = x0 + 5; x < x1; x += 8) st.push(quick([[x, y], [x - 6, y + (up ? -6 : 6)]])); return st; }
  function zigzag(x0, y, x1, n = 6, a = 5) { const p = [[x0, y]], L = x1 - x0; for (let i = 0; i < n; i++) p.push([x0 + L * (i + 0.25) / n, y - a], [x0 + L * (i + 0.75) / n, y + a]); p.push([x1, y]); return p; }
  function coil(x0, y, x1, loops = 7, a = 9) { const p = [], N = loops * 18; for (let i = 0; i <= N; i++) { const u = i / N, t = u * loops * 2 * Math.PI; p.push([x0 + (x1 - x0) * u + 4 * Math.sin(t), y - a * Math.cos(t)]); } return p; }
  function blob(cx, cy, r, n = 24) { const p = [], ph = R(0, 6.28); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (1 + 0.22 * Math.sin(3 * a + ph) + 0.1 * Math.sin(5 * a + ph * 2)); p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); } return p; }
  function sparkle(x, y, s, bright) {
    const st = [quick([[x, y - s], [x, y + s]]), quick([[x - s * 0.7, y], [x + s * 0.7, y]])];
    if (bright) st.push(quick([[x - s * 0.35, y - s * 0.35], [x + s * 0.35, y + s * 0.35]]), quick([[x - s * 0.35, y + s * 0.35], [x + s * 0.35, y - s * 0.35]]));
    return st;
  }
  function pentagram(x, y, r) { const p = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; p.push([x + r * Math.cos(a), y + r * Math.sin(a)]); } return p; }

  /* ---------- physics ---------- */
  const PHYS = [
    () => { // block on an incline, free-body diagram
      const m = RI(2, 10), th = pick([30, 37, 45]), s = Math.sin(th * Math.PI / 180);
      return {
        lines: [`F = ma`, `mg sin${th}° = ${(m * 9.8 * s).toFixed(1)} N`, `a = g sinθ = ${(9.8 * s).toFixed(2)} m/s²`],
        fig: () => {
          const t = th * Math.PI / 180, W2 = 125, Hh = W2 * Math.tan(t) * 0.85 + 30, top = Hh - W2 * Math.tan(t) * 0.85;
          const tt = Math.atan2(Hh - top, W2), d = [Math.cos(tt), Math.sin(tt)], n = [Math.sin(tt), -Math.cos(tt)], bs = 22;
          const A = [0, top], S0 = [A[0] + d[0] * W2 * 0.32 / Math.cos(tt), A[1] + d[1] * W2 * 0.32 / Math.cos(tt)];
          const P1 = [S0[0] + d[0] * bs, S0[1] + d[1] * bs], P2 = [P1[0] + n[0] * bs, P1[1] + n[1] * bs], P3 = [S0[0] + n[0] * bs, S0[1] + n[1] * bs];
          const c = [(S0[0] + P2[0]) / 2, (S0[1] + P2[1]) / 2];
          return {
            w: W2 + 30, h: Hh + 10,
            strokes: [[[0, Hh], [W2, Hh], A, [0, Hh]], [S0, P1, P2, P3, S0], ...arrow(c[0], c[1], c[0], c[1] + 42), ...arrow(c[0], c[1], c[0] + n[0] * 38, c[1] + n[1] * 38),
              ...arrow(c[0], c[1], c[0] - d[0] * 30, c[1] - d[1] * 30), circlePts(W2, Hh, 20, Math.PI, tt)],
            labels: [{ t: 'mg', x: c[0] + 4, y: c[1] + 44 }, { t: 'N', x: c[0] + n[0] * 40 + 2, y: c[1] + n[1] * 40 }, { t: 'f', x: c[0] - d[0] * 34 - 8, y: c[1] - d[1] * 34 }, { t: 'θ', x: W2 - 34, y: Hh - 5 }],
          };
        },
      };
    },
    () => { // projectile range
      const v = RI(10, 30), th = pick([30, 45, 60]), t = th * Math.PI / 180, Rg = v * v * Math.sin(2 * t) / 9.8;
      return {
        lines: [`R = v² sin2θ / g`, `v = ${v} m/s, θ = ${th}°`, `R ≈ ${Rg.toFixed(1)} m`],
        fig: () => {
          const L = 135, hp = L * Math.tan(t) / 4, top = 14, base = top + hp, st = [...ground(0, L + 12, base)], path = [];
          for (let i = 0; i <= 40; i++) { const u = i / 40; path.push([6 + L * u, base - 4 * hp * u * (1 - u)]); }
          for (let i = 0; i < 40; i += 4) st.push(quick([path[i], path[i + 2]]));
          for (const u of [0.2, 0.5, 0.8]) { const i = Math.round(u * 40); st.push(circlePts(path[i][0], path[i][1], 3.5, 0, Math.PI * 2)); }
          const vx = 34 * Math.cos(t), vy = 34 * Math.sin(t);
          st.push(...arrow(6, base, 6 + vx, base - vy), ...dashed(6, base, 6 + vx, base, 3), ...dashed(6 + vx, base, 6 + vx, base - vy, 3));
          st.push(...dbl(6, base + 12, 6 + L, base + 12));
          const anim = (A, k) => { const u = Math.min(1, (k % 2.8) / 2.2), q = [6 + L * u, base - 4 * hp * u * (1 - u)]; A.fill(q[0], q[1], 3.6); A.ring(q[0], q[1], 6, 0.3);
            if (u >= 1) A.ring(q[0], q[1], 6 + (k % 2.8 - 2.2) * 30, Math.max(0, 0.6 - (k % 2.8 - 2.2))); };
          return { w: L + 20, h: base + 24, strokes: st, anim, labels: [{ t: 'v', x: 6 + vx - 2, y: base - vy - 4 }, { t: 'R', x: 6 + L / 2 - 4, y: base + 26 }] };
        },
      };
    },
    () => { // pendulum period
      const L = pick([0.5, 1, 2, 3]);
      return {
        lines: [`T = 2π√(L/g)`, `L = ${L} m`, `T ≈ ${(2 * Math.PI * Math.sqrt(L / 9.8)).toFixed(2)} s`],
        fig: () => {
          const px = 70, py = 10, Lp = 88, a = R(0.35, 0.5), bx = px + Lp * Math.sin(a), by = py + Lp * Math.cos(a);
          const swing = []; for (let i = 0; i <= 16; i++) { const q = -a + 2 * a * i / 16; swing.push([px + (Lp + 6) * Math.sin(q), py + (Lp + 6) * Math.cos(q)]); }
          const st = [...ground(30, 110, py, true), hide([[px, py], [bx, by]]), ...dashed(px, py, px, py + Lp + 4, 4), hide(circlePts(bx, by, 8)), ...hatch(bx - 4, by - 4, 8, 8, 3).map(hide)];
          for (let i = 0; i < 16; i += 2) st.push(quick([swing[i], swing[i + 1]]));
          st.push(circlePts(px, py, 22, Math.PI / 2 - a, a));
          const anim = (A, k) => { const q = a * Math.cos(k * 2.4), qx = px + Lp * Math.sin(q), qy = py + Lp * Math.cos(q); A.line(px, py, qx, qy); A.ring(qx, qy, 8, 1); A.fill(qx, qy, 3, 0.6); };
          return { w: 140, h: by + 18, strokes: st, anim, labels: [{ t: 'L', x: (px + bx) / 2 + 5, y: (py + by) / 2 }, { t: 'θ', x: px + 4, y: py + 34 }, { t: 'm', x: bx + 11, y: by + 4 }] };
        },
      };
    },
    () => { // Hooke's law
      const k = RI(2, 20) * 10, x = RI(2, 15);
      return {
        lines: [`F = −kx`, `k = ${k} N/m, x = ${x} cm`, `|F| = ${nice(k * x / 100)} N`],
        fig: () => ({
          w: 150, h: 78,
          strokes: [[[8, 4], [8, 62]], ...Array.from({ length: 7 }, (_, i) => quick([[8, 8 + i * 8], [2, 14 + i * 8]])), [[8, 62], [148, 62]],
            [[8, 40], [16, 40]], coil(16, 40, 92, 7, 9), [[92, 40], [100, 40]], rect(100, 24, 34, 38), ...arrow(132, 14, 104, 14), ...dashed(80, 66, 80, 76, 2), ...dbl(80, 72, 100, 72)],
          labels: [{ t: 'F', x: 136, y: 18 }, { t: 'x', x: 86, y: 86 }, { t: 'k', x: 48, y: 22 }],
        }),
      };
    },
    () => { // Ohm's law circuit
      const V = pick([6, 9, 12, 24]), Rr = pick([2, 3, 4, 6, 8]);
      return {
        lines: [`V = IR`, `I = ${V} V / ${Rr} Ω`, `= ${nice(V / Rr)} A`],
        fig: () => ({
          w: 150, h: 104,
          strokes: [[[10, 46], [10, 14], [52, 14]], zigzag(52, 14, 96, 6, 6), [[96, 14], [140, 14], [140, 92], [10, 92], [10, 60]],
            [[-2, 46], [22, 46]], [[4, 54], [16, 54]], [[10, 54], [10, 60]], ...arrow(80, 92, 64, 92)],
          labels: [{ t: `${V}V`, x: 22, y: 58 }, { t: `${Rr}Ω`, x: 64, y: 34 }, { t: 'I', x: 70, y: 86 }, { t: '+', x: 24, y: 42 }],
        }),
      };
    },
    () => ({ // gravitation
      lines: [`F = G m₁m₂ / r²`, `G = 6.67 × 10⁻¹¹`],
      fig: () => ({
        w: 160, h: 80,
        strokes: [circlePts(28, 36, 22), ...hatch(14, 22, 16, 16, 4), circlePts(136, 36, 11), ...dashed(28, 36, 136, 36, 4), ...arrow(52, 26, 76, 26), ...arrow(122, 26, 98, 26), ...dbl(28, 68, 136, 68)],
        labels: [{ t: 'm₁', x: 18, y: 12 }, { t: 'm₂', x: 128, y: 20 }, { t: 'F', x: 60, y: 20 }, { t: 'F', x: 104, y: 20 }, { t: 'r', x: 80, y: 82 }],
      }),
    }),
    () => { // wave speed
      const f = RI(2, 9), lam = pick([0.5, 1, 2, 3]);
      return {
        lines: [`v = fλ`, `= ${f} Hz × ${lam} m`, `= ${nice(f * lam)} m/s`],
        fig: () => {
          const W2 = 150, y0 = 46, A = 18, st = [[[0, y0], [W2, y0]], waveAlong(0, y0, W2, y0, -A, 2)];
          st.push(...dbl(W2 / 8, y0 - A - 8, W2 / 8 + W2 / 2, y0 - A - 8), ...dbl(W2 / 8 + W2 / 2 + 10, y0, W2 / 8 + W2 / 2 + 10, y0 - A));
          return { w: W2 + 10, h: y0 + A + 8, strokes: st, labels: [{ t: 'λ', x: W2 / 8 + W2 / 4 - 3, y: y0 - A - 12 }, { t: 'A', x: W2 * 0.7 + 4, y: y0 - 6 }] };
        },
      };
    },
    () => { // mass-energy
      const m = RI(1, 9);
      return {
        lines: [`E = mc²`, `m = ${m} g`, `E = ${sci(m * 9e13, 1)} J`],
        fig: () => {
          const c = 48, st = [rect(c - 9, c - 9, 18, 18), ...hatch(c - 9, c - 9, 18, 18, 4)];
          for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2, r0 = 16, r1 = i % 2 ? 34 : 44; st.push(quick([[c + r0 * Math.cos(a), c + r0 * Math.sin(a)], [c + r1 * Math.cos(a), c + r1 * Math.sin(a)]])); }
          return { w: 2 * c + 40, h: 2 * c, strokes: st, labels: [{ t: 'm → E', x: 2 * c - 2, y: c + 4 }] };
        },
      };
    },
    () => { // kinematics with a v-t graph
      const u = RI(0, 5), a = RI(1, 4), t = RI(2, 6), v = u + a * t, s = u * t + a * t * t / 2;
      return {
        lines: [`v = u + at`, `= ${u} + ${a}·${t} = ${v} m/s`, `s = area = ${s} m`],
        fig: () => {
          const W2 = 130, H2 = 90, vmax = v * 1.15, mx = x => 10 + x / (t * 1.2) * W2, my = y => H2 - y / vmax * (H2 - 10);
          const st = [...arrow(10, H2, W2 + 16, H2), ...arrow(10, H2, 10, 0), [[mx(0), my(u)], [mx(t), my(v)]], [[mx(t), my(v)], [mx(t), H2]]];
          for (let x = 0.3; x < t; x += t / 14) st.push(quick([[mx(x), H2], [mx(x), my(u + a * x)]]));
          return { w: W2 + 22, h: H2 + 16, strokes: st, labels: [{ t: 't', x: W2 + 12, y: H2 + 14 }, { t: 'v', x: 0, y: 10 }, { t: `${t}s`, x: mx(t) - 6, y: H2 + 14 }] };
        },
      };
    },
  ];

  /* ---------- quantum ---------- */
  const QUANT = [
    () => { // particle in a box
      const n = RI(1, 4);
      return {
        lines: [`ψₙ = √(2/L) sin(nπx/L)`, `Eₙ = n²h² / 8mL²`, `E${sub(n)} = ${n * n}E₁`],
        fig: () => {
          const L = 112, x0 = 14, base = 112, st = [[[x0, 0], [x0, base], [x0 + L, base], [x0 + L, 0]]], lab = [];
          for (let k = 1; k <= 4; k++) {
            const y = base - k * k * 6.2 - 4, p = [];
            st.push(...dashed(x0, y, x0 + L, y, 3));
            for (let i = 0; i <= 50; i++) { const u = i / 50; p.push([x0 + L * u, y - (k === n ? 9 : 6) * Math.sin(k * Math.PI * u)]); }
            st.push(k === n ? p : quick(p));
            lab.push({ t: `n=${k}`, x: x0 + L + 4, y: y + 4 });
          }
          return { w: x0 + L + 36, h: base + 6, strokes: st, labels: lab };
        },
      };
    },
    () => { // hydrogen spectrum
      const [ni, nf] = pick([[3, 2], [4, 2], [5, 2], [2, 1], [3, 1]]), dE = 13.6 * (1 / nf ** 2 - 1 / ni ** 2), lam = 1239.84 / dE;
      return {
        lines: [`Eₙ = −13.6 eV / n²`, `n=${ni} → ${nf}: ΔE = ${dE.toFixed(2)} eV`, `λ = hc/ΔE ≈ ${lam.toFixed(0)} nm`],
        fig: () => {
          const yv = n => 10 + 100 / n, st = [...dashed(24, 8, 104, 8, 3)], lab = [{ t: '∞', x: 8, y: 12 }];
          for (let n = 1; n <= 5; n++) { st.push([[24, yv(n)], [104, yv(n)]]); if (n <= 3) lab.push({ t: `n=${n}`, x: 0, y: yv(n) + 4 }); }
          st.push(...arrow(64, yv(ni), 64, yv(nf)), ...wavyArrow(68, (yv(ni) + yv(nf)) / 2, 140, (yv(ni) + yv(nf)) / 2 - 18, 3, 5));
          return { w: 150, h: 118, strokes: st, labels: [...lab, { t: 'hf', x: 128, y: (yv(ni) + yv(nf)) / 2 - 24 }] };
        },
      };
    },
    () => { // photoelectric effect
      const f = RI(5, 9), E = 6.626e-34 * f * 1e14;
      return {
        lines: [`E = hf`, `f = ${f} × 10¹⁴ Hz`, `E ≈ ${sci(E)} J`, `≈ ${(E / 1.602e-19).toFixed(2)} eV`],
        fig: () => ({
          w: 150, h: 96,
          strokes: [rect(70, 66, 76, 18), ...hatch(70, 66, 76, 18, 6), ...wavyArrow(4, 6, 84, 62, 4, 6), circlePts(112, 40, 4), ...arrow(116, 36, 138, 10)],
          labels: [{ t: 'hf', x: 22, y: 46 }, { t: 'e⁻', x: 100, y: 34 }, { t: 'metal', x: 92, y: 98 }],
        }),
      };
    },
    () => ({ // uncertainty with a wave packet
      lines: [`Δx Δp ≥ ħ/2`, `ħ = 1.055 × 10⁻³⁴ J·s`],
      fig: () => {
        const W2 = 150, y0 = 42, A = 26, g = u => Math.exp(-(((u - 0.5) / 0.16) ** 2)), p = [], up = [], dn = [];
        for (let i = 0; i <= 120; i++) { const u = i / 120; p.push([W2 * u, y0 - A * g(u) * Math.cos(u * 46)]); }
        for (let i = 0; i <= 30; i++) { const u = 0.15 + 0.7 * i / 30; up.push([W2 * u, y0 - A * g(u) - 2]); dn.push([W2 * u, y0 + A * g(u) + 2]); }
        const st = [[[0, y0], [W2, y0]], p, quick(up), quick(dn), ...dbl(W2 * 0.34, y0 + 34, W2 * 0.66, y0 + 34)];
        return { w: W2 + 6, h: y0 + 44, strokes: st, labels: [{ t: 'Δx', x: W2 / 2 - 8, y: y0 + 50 }] };
      },
    }),
    () => ({ // double slit
      lines: [`d sinθ = mλ`, `bright where waves add`],
      fig: () => {
        const bx = 52, s1 = 40, s2 = 60, st = [circlePts(8, 50, 2.5, 0, 6.3), [[bx, 0], [bx, s1 - 3]], [[bx, s1 + 3], [bx, s2 - 3]], [[bx, s2 + 3], [bx, 100]], [[146, 0], [146, 100]]];
        for (const r of [14, 28]) st.push(quick(circlePts(8, 50, r, -0.9, 1.8)));
        for (const s of [s1, s2]) for (const r of [14, 30, 48, 66]) st.push(quick(circlePts(bx, s, r, -0.75, 1.5)));
        const I = []; for (let i = 0; i <= 60; i++) { const y = i / 60 * 100, q = (y - 50) / 50; I.push([146 + 16 * Math.cos(q * 9) ** 2 * Math.exp(-q * q * 2), y]); }
        st.push(I);
        return { w: 168, h: 104, strokes: st, labels: [{ t: 'd', x: bx - 12, y: 54 }, { t: 'screen', x: 120, y: 114 }] };
      },
    }),
    () => { // de Broglie wavelength of an electron
      const v = RI(1, 9), lam = 6.626e-34 / (9.109e-31 * v * 1e6) * 1e9;
      return {
        lines: [`λ = h / p = h / mv`, `v = ${v} × 10⁶ m/s`, `λ ≈ ${lam.toFixed(3)} nm`],
        fig: () => {
          const p = []; for (let i = 0; i <= 90; i++) { const u = i / 90, e = Math.sin(Math.PI * u); p.push([10 + 120 * u, 30 - 14 * e * Math.sin(u * 40)]); }
          return { w: 150, h: 60, strokes: [p, circlePts(70, 30, 4), ...arrow(76, 50, 120, 50)], labels: [{ t: 'e⁻', x: 62, y: 18 }, { t: 'v', x: 124, y: 54 }] };
        },
      };
    },
    () => ({ // Bohr atom
      lines: [`rₙ = n² a₀`, `a₀ ≈ 0.529 Å`, `r₃ = 9a₀ ≈ 4.76 Å`],
      fig: () => {
        const c = 56, st = [circlePts(c, c, 5), ...hatch(c - 3, c - 3, 6, 6, 2)];
        [[12, 0.4], [28, 2.2], [52, 4.1]].forEach(([r, a]) => { st.push(circlePts(c, c, r)); st.push(circlePts(c + r * Math.cos(a), c + r * Math.sin(a), 3, 0, 6.3)); });
        st.push(...wavyArrow(c + 28 * Math.cos(-0.6), c + 28 * Math.sin(-0.6), c + 70, c - 50, 3, 4));
        return { w: 2 * c + 26, h: 2 * c, strokes: st, labels: [{ t: '+', x: c + 7, y: c - 5 }, { t: 'n=3', x: c + 30, y: c + 50 }] };
      },
    }),
    () => ({ // harmonic oscillator + Schrödinger
      lines: [`iħ ∂ψ/∂t = Ĥψ`, `Eₙ = (n + ½)ħω`],
      fig: () => {
        const W2 = 140, H2 = 110, mx = x => (x + 3.2) / 6.4 * W2, my = E => H2 - E / 3.6 * (H2 - 6), st = [], U = [];
        for (let i = 0; i <= 50; i++) { const x = -3.2 + 6.4 * i / 50, E = x * x / 2; if (E <= 3.6) U.push([mx(x), my(E)]); }
        st.push(U, [[0, H2], [W2, H2]]);
        const psi = [x => Math.exp(-x * x / 2), x => 1.4 * x * Math.exp(-x * x / 2), x => 0.7 * (2 * x * x - 1) * Math.exp(-x * x / 2)];
        psi.forEach((f, n) => {
          const E = n + 0.5, xm = Math.sqrt(2 * E), p = [];
          st.push(...dashed(mx(-xm), my(E), mx(xm), my(E), 3));
          for (let i = 0; i <= 50; i++) { const x = -3 + 6 * i / 50; p.push([mx(x), my(E) - 12 * f(x)]); }
          st.push(quick(p));
        });
        return { w: W2 + 6, h: H2 + 4, strokes: st, labels: [{ t: 'U(x)', x: W2 - 30, y: 12 }] };
      },
    }),
    () => ({ // qubit on a Bloch sphere (spins in 3D)
      lines: [`|ψ⟩ = α|0⟩ + β|1⟩`, `|α|² + |β|² = 1`],
      mesh: 'bloch', meshLabels: [{ t: '|0⟩', x: 0.54, y: 0.0 }, { t: '|1⟩', x: 0.54, y: 1.04 }],
    }),
    () => ({ // entanglement
      lines: [`|Φ⁺⟩ = (|00⟩ + |11⟩) / √2`, `measure one, know the other`],
      fig: () => ({
        w: 160, h: 70,
        strokes: [circlePts(18, 36, 12), circlePts(140, 36, 12), waveAlong(30, 36, 128, 36, 5, 5), ...arrow(18, 46, 18, 26), ...arrow(140, 46, 140, 26)],
        labels: [{ t: 'A', x: 12, y: 66 }, { t: 'B', x: 134, y: 66 }],
      }),
    }),
  ];
  GENS.push(...PHYS, ...QUANT);

  MESH.bloch = () => {
    const v = [], P = [ring(v, 0, 1, 22)];
    const s = v.length, p = []; for (let i = 0; i < 22; i++) { const t = i / 22 * Math.PI * 2; v.push([Math.sin(t), Math.cos(t), 0]); p.push(s + i); } p.push(s); P.push(p);
    const th = R(0.6, 1.1), ph = R(0, 6.28), tip = [Math.sin(th) * Math.cos(ph), Math.cos(th), Math.sin(th) * Math.sin(ph)];
    const o = v.length; v.push([0, -1.25, 0], [0, 1.25, 0], [0, 0, 0], tip);
    const back = tip.map(c => c * 0.82), side = [-Math.sin(ph) * 0.09, 0, Math.cos(ph) * 0.09];
    v.push([back[0] + side[0], back[1] + 0.06, back[2] + side[2]], [back[0] - side[0], back[1] - 0.06, back[2] - side[2]]);
    P.push([o, o + 1], [o + 2, o + 3], [o + 4, o + 3, o + 5]);
    return { v, P };
  };

  /* ---------- the sky: rare, detailed ---------- */
  const LAND = [
    [[-168, 66], [-162, 70], [-156, 71], [-140, 70], [-128, 70], [-115, 68], [-95, 72], [-85, 69], [-80, 63], [-94, 59], [-90, 57], [-82, 55], [-79, 52], [-77, 60], [-70, 59], [-64, 60], [-61, 56], [-56, 52], [-60, 47], [-66, 45], [-70, 43], [-74, 40], [-76, 36], [-81, 31], [-80, 26], [-82, 25], [-83, 29], [-90, 30], [-97, 27], [-97, 22], [-95, 19], [-90, 21], [-87, 21], [-88, 16], [-83, 15], [-83, 10], [-79, 9], [-80, 7], [-85, 10], [-92, 14], [-96, 16], [-105, 20], [-106, 23], [-110, 24], [-112, 29], [-115, 30], [-117, 33], [-121, 35], [-124, 40], [-124, 46], [-123, 49], [-130, 54], [-134, 58], [-140, 60], [-147, 61], [-152, 59], [-158, 57], [-164, 55], [-158, 59], [-162, 60], [-165, 62], [-168, 66]],
    [[-80, 8], [-77, 8], [-72, 12], [-63, 11], [-60, 8], [-52, 5], [-50, 1], [-44, -2], [-35, -5], [-35, -9], [-39, -14], [-39, -18], [-41, -22], [-48, -26], [-49, -29], [-53, -34], [-58, -36], [-57, -38], [-62, -39], [-65, -42], [-64, -47], [-68, -50], [-69, -53], [-71, -55], [-75, -50], [-75, -44], [-73, -37], [-71, -30], [-70, -18], [-76, -14], [-80, -7], [-81, -3], [-80, 1], [-78, 3], [-77, 7], [-80, 8]],
    [[-17, 21], [-16, 15], [-17, 13], [-15, 11], [-13, 8], [-8, 4], [-3, 5], [3, 6], [9, 4], [9, 1], [12, -5], [13, -12], [12, -17], [15, -27], [18, -33], [20, -35], [25, -34], [30, -31], [33, -26], [35, -22], [35, -18], [40, -15], [40, -10], [39, -5], [42, 0], [46, 2], [51, 11], [44, 11], [43, 13], [39, 17], [37, 21], [35, 25], [33, 28], [32, 31], [25, 32], [20, 31], [15, 32], [11, 33], [10, 37], [3, 37], [-2, 35], [-6, 36], [-9, 33], [-10, 29], [-13, 27], [-17, 21]],
    [[-9, 37], [-9, 43], [-2, 43], [-1, 46], [-4, 48], [0, 49], [2, 51], [5, 53], [8, 54], [8, 57], [10, 57], [11, 54], [14, 54], [20, 55], [22, 58], [24, 60], [22, 61], [21, 64], [25, 66], [22, 66], [18, 63], [17, 61], [18, 59], [16, 56], [12, 56], [11, 59], [8, 58], [5, 59], [5, 62], [10, 64], [14, 68], [19, 70], [26, 71], [31, 70], [40, 68], [44, 68], [50, 69], [60, 70], [68, 72], [73, 73], [80, 73], [88, 75], [100, 78], [110, 76], [120, 73], [130, 72], [140, 72], [150, 71], [160, 70], [170, 70], [180, 68], [178, 64], [172, 62], [163, 60], [162, 56], [156, 51], [156, 57], [160, 61], [154, 59], [143, 59], [137, 54], [141, 52], [140, 48], [135, 43], [130, 42], [129, 37], [127, 35], [126, 37], [125, 40], [121, 39], [122, 37], [119, 35], [121, 32], [122, 30], [120, 26], [116, 23], [110, 21], [108, 22], [106, 19], [109, 12], [105, 9], [103, 10], [100, 13], [99, 8], [101, 3], [104, 1], [100, 6], [98, 9], [97, 17], [94, 19], [92, 22], [88, 22], [86, 20], [80, 15], [80, 10], [77, 8], [73, 17], [72, 21], [68, 23], [66, 25], [62, 25], [57, 26], [56, 27], [52, 28], [49, 30], [48, 29], [50, 26], [51, 24], [56, 25], [57, 23], [60, 22], [55, 17], [52, 16], [45, 13], [43, 13], [39, 21], [35, 28], [34, 31], [36, 36], [30, 37], [27, 37], [26, 40], [29, 41], [28, 43], [24, 40], [23, 37], [21, 39], [19, 42], [15, 45], [13, 46], [12, 44], [16, 41], [16, 38], [12, 38], [15, 41], [11, 43], [8, 44], [4, 43], [3, 42], [0, 40], [-1, 37], [-5, 36], [-9, 37]],
    [[113, -22], [114, -26], [115, -34], [118, -35], [123, -34], [129, -32], [132, -32], [135, -35], [138, -35], [140, -38], [144, -38], [147, -38], [150, -37], [153, -31], [153, -25], [150, -22], [146, -19], [145, -15], [142, -11], [141, -17], [136, -16], [137, -12], [131, -11], [129, -15], [126, -14], [122, -17], [120, -20], [113, -22]],
    [[-73, 78], [-60, 82], [-40, 83], [-22, 82], [-18, 77], [-22, 70], [-27, 68], [-40, 65], [-44, 60], [-50, 62], [-53, 67], [-55, 71], [-60, 76], [-73, 78]],
    [[-5, 50], [1, 51], [2, 53], [0, 54], [-2, 56], [-2, 58], [-5, 58], [-6, 56], [-5, 54], [-3, 54], [-5, 52], [-5, 50]],
    [[-10, 52], [-6, 52], [-6, 55], [-8, 55], [-10, 54], [-10, 52]],
    [[130, 31], [132, 34], [135, 34], [140, 35], [141, 38], [142, 41], [140, 41], [139, 38], [136, 37], [133, 36], [130, 33], [130, 31]],
    [[140, 42], [145, 43], [142, 45], [140, 42]],
    [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17], [44, -25]],
    [[95, 5], [98, 4], [104, -2], [106, -6], [102, -4], [95, 5]],
    [[109, 1], [117, 7], [119, 1], [116, -4], [110, -3], [109, 1]],
    [[131, -1], [141, -3], [150, -10], [143, -9], [138, -8], [131, -1]],
    [[105, -6], [114, -7], [114, -8], [106, -7], [105, -6]],
    [[172, -34], [175, -37], [178, -38], [175, -41], [172, -41], [172, -34]],
    [[172, -41], [174, -42], [171, -46], [167, -46], [172, -41]],
    [[-24, 65], [-14, 66], [-14, 64], [-22, 63], [-24, 65]],
    [[-85, 22], [-74, 20], [-77, 20], [-82, 23], [-85, 22]],
    [[-80, 63], [-62, 66], [-70, 71], [-80, 73], [-90, 71], [-80, 63]],
    [[120, 18], [122, 18], [126, 7], [124, 7], [120, 18]],
    [[80, 9], [82, 7], [81, 6], [80, 9]],
  ];
  const ll2v = (lon, lat) => { const a = lon * Math.PI / 180, b = lat * Math.PI / 180; return [Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)]; };
  MESH.earth = () => {
    const v = [], P = [], ink = [], alpha = [];
    const poly = (pts, col, al) => { const s = v.length; pts.forEach(p => v.push(p)); P.push(pts.map((_, i) => s + i)); ink.push(col); alpha.push(al); };
    for (const lat of [-60, -30, 0, 30, 60]) { const p = []; for (let lon = -180; lon <= 180; lon += 6) p.push(ll2v(lon, lat)); poly(p, '#8fb4e8', lat ? 0.45 : 0.7); }
    for (let lon = -180; lon < 180; lon += 30) { const p = []; for (let lat = -90; lat <= 90; lat += 6) p.push(ll2v(lon, lat)); poly(p, '#8fb4e8', 0.45); }
    for (const c of LAND) {
      const p = [];
      for (let i = 0; i < c.length - 1; i++) {
        const [a1, b1] = c[i], [a2, b2] = c[i + 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(a2 - a1), Math.abs(b2 - b1)) / 3));
        for (let k = 0; k < n; k++) p.push(ll2v(a1 + (a2 - a1) * k / n, b1 + (b2 - b1) * k / n));
      }
      p.push(ll2v(...c[c.length - 1]));
      poly(p, '#9fd6a8', 1);
    }
    const ant = []; for (let lon = -180; lon <= 180; lon += 6) ant.push(ll2v(lon, -72 + 4 * Math.sin(lon / 25) + 2 * Math.sin(lon / 9)));
    poly(ant, '#ece8dc', 0.9);
    return { v, P, ink, alpha, cull: true, segMs: 9 };
  };

  function moonFig() {
    const r = R(60, 70), C = r + 6, st = [circlePts(C, C, r)];
    const k = R(-0.75, 0.3), term = [];
    for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + Math.PI * i / 40, y = r * Math.sin(a); term.push([C + k * Math.sqrt(Math.max(0, r * r - y * y)), C + y]); }
    st.push(term);
    for (let y = -r + 3; y < r - 1; y += 3.4) { const hw = Math.sqrt(r * r - y * y), x0 = C - hw + 1.5, x1 = C + k * hw - 1; if (x1 - x0 > 2) st.push(quick([[x0, C + y], [x1, C + y]])); }
    for (let i = 0; i < 5; i++) { // maria
      const a = R(0, 6.28), d = R(0.1, 0.55) * r, bx = C + d * Math.cos(a), by = C + d * Math.sin(a), br = R(8, 15);
      for (let j = 0; j < 16; j++) { const q = R(0, 6.28), dd = Math.sqrt(Math.random()) * br * 0.8, x = bx + dd * Math.cos(q), y = by + dd * Math.sin(q); st.push(quick([[x, y], [x + 0.9, y + 0.9]])); }
    }
    let big = null; const placed = [];
    for (let i = 0; i < 40 && placed.length < 14; i++) { // craters, squashed toward the edge, never overlapping
      const d = Math.sqrt(Math.random()) * r * 0.9, a = R(0, 6.28), cr = (placed.length < 3 ? R(6, 9) : R(1.8, 4.5));
      if (d + cr > r - 2) continue;
      const cx = C + d * Math.cos(a), cy = C + d * Math.sin(a);
      if (placed.some(([x, y, q]) => Math.hypot(x - cx, y - cy) < q + cr + 4)) continue;
      placed.push([cx, cy, cr]);
      const f = Math.sqrt(1 - (d / r) ** 2) * 0.8 + 0.2, p = [];
      for (let j = 0; j <= 18; j++) { const t = j / 18 * Math.PI * 2, lx = cr * Math.cos(t) * f, ly = cr * Math.sin(t); p.push([cx + lx * Math.cos(a) - ly * Math.sin(a), cy + lx * Math.sin(a) + ly * Math.cos(a)]); }
      st.push(quick(p));
      if (cr > 4) { st.push(quick(circlePts(cx + cr * 0.25, cy + cr * 0.15, cr * 0.65, 0.4, 2.2))); if (!big) big = [cx, cy, cr]; }
    }
    if (big) for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + R(-0.2, 0.2), L = R(10, 20); st.push(quick([[big[0] + big[2] * 1.2 * Math.cos(a), big[1] + big[2] * 1.2 * Math.sin(a)], [big[0] + (big[2] + L) * Math.cos(a), big[1] + (big[2] + L) * Math.sin(a)]])); }
    return { w: 2 * C, h: 2 * C, strokes: st, labels: [] };
  }

  function constellation(stars, links, dashedLinks = []) {
    const W2 = R(165, 195), H2 = W2 * 0.7, P = s => [s[0] * W2, s[1] * H2 + 6], st = [];
    for (const [a, b] of links) st.push([P(stars[a]), P(stars[b])]);
    for (const [a, b] of dashedLinks) { const [x1, y1] = P(stars[a]), [x2, y2] = P(stars[b]); st.push(...dashed(x1, y1, x2, y2, 4)); }
    for (const s of stars) { const [x, y] = P(s); st.push(...sparkle(x, y, 2.5 + s[2] * 5, s[2] > 0.75)); }
    for (let i = 0; i < 26; i++) { const x = R(0, W2), y = R(0, H2 + 6); st.push(quick([[x, y], [x + 0.9, y + 0.9]])); }
    for (let i = 0; i < 2; i++) st.push(quick(pentagram(R(10, W2 - 10), R(10, H2), R(4, 6))));
    const anim = (A, k) => stars.forEach((s, i) => { const [x, y] = P(s), tw = Math.max(0, Math.sin(k * (1.3 + i * 0.37) + i * 2.1)), L = (3 + s[2] * 7) * tw;
      if (L > 0.5) { A.line(x - L, y, x + L, y, tw * 0.9); A.line(x, y - L, x, y + L, tw * 0.9); } });
    return { w: W2 + 8, h: H2 + 14, strokes: st, anim, labels: [] };
  }

  const SKY = [
    () => ({ lines: [`Earth`, `R ≈ 6,371 km`, `g = 9.81 m/s²`], mesh: 'earth', meshSize: R(175, 215), meshScale: 0.46, limb: true, tilt: R(0.25, 0.42), ink: '#8fb4e8' }),
    () => ({ lines: [`Moon`, `384,400 km away`, `g = 1.62 m/s²`], fig: moonFig, ink: '#ece8dc' }),
    () => ({ lines: [`Orion`, `Betelgeuse ≈ 550 ly`, `Rigel ≈ 860 ly`], ink: '#d9b96a',
      fig: () => constellation([[0.22, 0.18, 1], [0.66, 0.22, 0.7], [0.44, 0.04, 0.4], [0.36, 0.52, 0.6], [0.45, 0.49, 0.65], [0.54, 0.46, 0.55], [0.3, 0.92, 0.6], [0.72, 0.88, 1], [0.44, 0.62, 0.3], [0.45, 0.7, 0.35]],
        [[0, 2], [2, 1], [0, 3], [1, 5], [3, 4], [4, 5], [3, 6], [5, 7]], [[4, 8], [8, 9]]) }),
    () => ({ lines: [`Ursa Major`, `follow the pointers`, `Polaris ≈ 430 ly`], ink: '#ece8dc',
      fig: () => constellation([[0.6, 0.45, 0.9], [0.58, 0.68, 0.8], [0.38, 0.76, 0.7], [0.36, 0.58, 0.5], [0.22, 0.6, 0.8], [0.1, 0.66, 0.8], [0, 0.82, 0.8], [0.64, 0.02, 0.95]],
        [[6, 5], [5, 4], [4, 3], [3, 0], [0, 1], [1, 2], [2, 3]], [[0, 7]]) }),
    () => ({ lines: [`Cassiopeia`, `1 ly ≈ 9.46 × 10¹² km`], ink: '#d9b96a',
      fig: () => constellation([[0.02, 0.35, 0.8], [0.24, 0.78, 0.85], [0.48, 0.52, 0.9], [0.72, 0.82, 0.75], [0.97, 0.3, 0.8]], [[0, 1], [1, 2], [2, 3], [3, 4]]) }),
  ];

  /* ---------- chemistry, biology, chess ---------- */
  function board(n, s, x0 = 0, y0 = 0) {
    const st = [rect(x0, y0, n * s, n * s)];
    for (let i = 1; i < n; i++) st.push(quick([[x0 + i * s, y0], [x0 + i * s, y0 + n * s]]), quick([[x0, y0 + i * s], [x0 + n * s, y0 + i * s]]));
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if ((r + c) % 2) { const a = x0 + c * s, b = y0 + r * s; st.push(quick([[a + 2, b + s - 2], [a + s * 0.4, b + s * 0.6]])); }
    return st;
  }
  const MORE = [
    () => ({ // water molecule
      lines: [`H₂O`, `bond angle ≈ 104.5°`, `M = 18.02 g/mol`],
      fig: () => {
        const O = [70, 26], a = 52.25 * Math.PI / 180, L = 44, H1 = [O[0] - L * Math.sin(a), O[1] + L * Math.cos(a)], H2 = [O[0] + L * Math.sin(a), O[1] + L * Math.cos(a)];
        const edge = (P, Q, r) => { const d = Math.hypot(Q[0] - P[0], Q[1] - P[1]); return [P[0] + (Q[0] - P[0]) * r / d, P[1] + (Q[1] - P[1]) * r / d]; };
        return {
          w: 150, h: 92,
          strokes: [circlePts(...O, 15), circlePts(...H1, 9), circlePts(...H2, 9), [edge(O, H1, 15), edge(H1, O, 9)], [edge(O, H2, 15), edge(H2, O, 9)], circlePts(...O, 24, Math.PI / 2 - a, 2 * a)],
          labels: [{ t: 'O', x: O[0] - 5, y: O[1] + 5 }, { t: 'H', x: H1[0] - 4, y: H1[1] + 5 }, { t: 'H', x: H2[0] - 4, y: H2[1] + 5 }, { t: 'δ−', x: O[0] + 18, y: O[1] - 8 }, { t: '104.5°', x: O[0] - 18, y: O[1] + 44 }],
        };
      },
    }),
    () => ({ // forming water, molecules drawn as balls
      lines: [`2H₂ + O₂ → 2H₂O`, `atoms in = atoms out`],
      fig: () => {
        const st = [], lab = [], ball = (x, y, r, t) => { st.push(circlePts(x, y, r)); lab.push({ t, x: x - 4, y: y + 4 }); };
        ball(11, 14, 10, 'H'); ball(31, 14, 10, 'H'); ball(11, 52, 10, 'H'); ball(31, 52, 10, 'H');
        ball(64, 33, 12, 'O'); ball(88, 33, 12, 'O');
        st.push(...arrow(106, 33, 128, 33));
        for (const y of [16, 56]) { ball(164, y, 12, 'O'); ball(144, y + 10, 9, 'H'); ball(184, y + 10, 9, 'H'); }
        return { w: 196, h: 76, strokes: st, labels: lab };
      },
    }),
    () => ({ // benzene ring
      lines: [`C₆H₆`, `benzene`, `6 π electrons`],
      fig: () => {
        const c = [56, 52], r = 28, P = i => [c[0] + r * Math.cos(Math.PI / 6 + i * Math.PI / 3), c[1] + r * Math.sin(Math.PI / 6 + i * Math.PI / 3)];
        const st = [[0, 1, 2, 3, 4, 5, 0].map(P), circlePts(...c, 17)], lab = [];
        for (let i = 0; i < 6; i++) { const [x, y] = P(i), ux = (x - c[0]) / r, uy = (y - c[1]) / r; st.push([[x + ux * 3, y + uy * 3], [x + ux * 14, y + uy * 14]]); lab.push({ t: 'H', x: x + ux * 21 - 4, y: y + uy * 21 + 5 }); }
        return { w: 116, h: 106, strokes: st, labels: lab };
      },
    }),
    () => { // ideal gas
      const n = RI(1, 4), T = RI(27, 40) * 10, V = pick([10, 20, 25, 50]);
      return {
        lines: [`PV = nRT`, `n = ${n} mol, T = ${T} K`, `V = ${V} L → P ≈ ${(n * 0.08206 * T / V).toFixed(2)} atm`],
        fig: () => {
          const st = [[[10, 10], [10, 96], [110, 96], [110, 10]], [[12, 36], [108, 36]], [[60, 36], [60, 4]], [[48, 4], [72, 4]], ...arrow(84, 12, 84, 32)];
          for (let i = 0; i < 9; i++) { const x = R(20, 100), y = R(46, 88), a = R(0, 6.28); st.push(circlePts(x, y, 2.5, 0, 6.3), quick([[x + 4 * Math.cos(a), y + 4 * Math.sin(a)], [x + 11 * Math.cos(a), y + 11 * Math.sin(a)]])); }
          return { w: 124, h: 100, strokes: st, labels: [{ t: 'P', x: 90, y: 24 }, { t: 'V', x: 114, y: 70 }] };
        },
      };
    },
    () => { // pH scale
      const k = RI(1, 13);
      return {
        lines: [`pH = −log[H⁺]`, `[H⁺] = 10${sup(-k)} M`, `pH = ${k}${k < 7 ? ' (acid)' : k > 7 ? ' (base)' : ''}`],
        fig: () => {
          const W2 = 150, s = W2 / 14, st = [rect(0, 20, W2, 14), ...hatch(0, 20, s * 7, 14, 5)], lab = [];
          for (let i = 1; i < 14; i++) st.push(quick([[i * s, 34], [i * s, 38]]));
          st.push(...arrow(k * s, 0, k * s, 18));
          lab.push({ t: '0', x: -2, y: 50 }, { t: '7', x: 7 * s - 3, y: 50 }, { t: '14', x: W2 - 8, y: 50 }, { t: 'acid', x: 6, y: 64 }, { t: 'base', x: W2 - 30, y: 64 });
          return { w: W2 + 6, h: 66, strokes: st, labels: lab };
        },
      };
    },
    () => ({ // DNA double helix
      lines: [`DNA`, `A–T   G–C`, `≈ 3 billion base pairs`],
      fig: () => {
        const W2 = 160, y0 = 34, A = 22, cyc = 2, s1 = [], s2 = [], st = [], lab = [], pairs = ['A', 'T', 'G', 'C'];
        for (let i = 0; i <= 80; i++) { const u = i / 80, x = W2 * u, ph = u * cyc * 2 * Math.PI; s1.push([x, y0 + A * Math.sin(ph)]); s2.push([x, y0 - A * Math.sin(ph)]); }
        st.push(s1, s2);
        for (let k = 1; k < 16; k++) { const u = k / 16, x = W2 * u, ph = u * cyc * 2 * Math.PI, a = y0 + A * Math.sin(ph), b = y0 - A * Math.sin(ph); if (Math.abs(a - b) > 6) st.push(quick([[x, a], [x, b]])); }
        for (const k of [2, 6, 10, 14]) { const u = k / 16, ph = u * cyc * 2 * Math.PI; if (Math.abs(Math.sin(ph)) > 0.5) lab.push({ t: pick(pairs), x: W2 * u + 2, y: y0 + 5 }); }
        return { w: W2 + 6, h: 2 * y0, strokes: st, labels: lab };
      },
    }),
    () => ({ // animal cell
      lines: [`cell`, `nucleus · mitochondria`, `≈ 37 trillion in you`],
      fig: () => {
        const c = [70, 54], st = [blob(...c, 50, 30), circlePts(c[0] - 6, c[1] - 4, 16), circlePts(c[0] - 2, c[1] - 6, 4, 0, 6.3)];
        for (const [x, y, a] of [[c[0] + 26, c[1] + 18, 0.5], [c[0] - 30, c[1] + 22, -0.4]]) {
          const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * Math.PI * 2, lx = 13 * Math.cos(t), ly = 6 * Math.sin(t); p.push([x + lx * Math.cos(a) - ly * Math.sin(a), y + lx * Math.sin(a) + ly * Math.cos(a)]); }
          st.push(p, quick(waveAlong(x - 10 * Math.cos(a), y - 10 * Math.sin(a), x + 10 * Math.cos(a), y + 10 * Math.sin(a), 3, 3, 24)));
        }
        st.push(quick(waveAlong(c[0] + 12, c[1] - 30, c[0] + 38, c[1] - 14, 4, 3, 30)));
        for (let i = 0; i < 12; i++) { const a = R(0, 6.28), d = R(24, 40), x = c[0] + d * Math.cos(a), y = c[1] + d * Math.sin(a) * 0.75; st.push(quick([[x, y], [x + 0.9, y + 0.9]])); }
        return { w: 140, h: 110, strokes: st, labels: [{ t: 'nucleus', x: c[0] - 26, y: c[1] - 24 }] };
      },
    }),
    () => ({ // Punnett square
      lines: [`Aa × Aa`, `1 AA : 2 Aa : 1 aa`, `3/4 show trait A`],
      fig: () => {
        const s = 34, x0 = 20, y0 = 20, st = [rect(x0, y0, 2 * s, 2 * s), [[x0 + s, y0], [x0 + s, y0 + 2 * s]], [[x0, y0 + s], [x0 + 2 * s, y0 + s]], ...hatch(x0 + s, y0 + s, s, s, 6)];
        const lab = [{ t: 'A', x: x0 + s / 2 - 4, y: y0 - 5 }, { t: 'a', x: x0 + 1.5 * s - 4, y: y0 - 5 }, { t: 'A', x: 4, y: y0 + s / 2 + 5 }, { t: 'a', x: 4, y: y0 + 1.5 * s + 5 },
          { t: 'AA', x: x0 + 6, y: y0 + s / 2 + 5 }, { t: 'Aa', x: x0 + s + 7, y: y0 + s / 2 + 5 }, { t: 'Aa', x: x0 + 7, y: y0 + 1.5 * s + 5 }, { t: 'aa', x: x0 + s + 7, y: y0 + 1.5 * s + 5 }];
        return { w: x0 + 2 * s + 6, h: y0 + 2 * s + 6, strokes: st, labels: lab };
      },
    }),
    () => ({ // wheat and the chessboard
      lines: [`1 + 2 + 4 + … + 2⁶³`, `= 2⁶⁴ − 1`, `≈ 1.8 × 10¹⁹ grains`],
      fig: () => {
        const s = 13, st = board(8, s, 0, 0), lab = [{ t: '1', x: 3, y: 7 * s + 10 }, { t: '2', x: s + 3, y: 7 * s + 10 }, { t: '4', x: 2 * s + 3, y: 7 * s + 10 }, { t: '8', x: 3 * s + 3, y: 7 * s + 10 }];
        return { w: 8 * s + 4, h: 8 * s + 4, strokes: st, labels: lab };
      },
    }),
    () => ({ // knight moves
      lines: [`knight on d4`, `8 squares to jump to`, `in a corner: only 2`],
      fig: () => {
        const s = 20, st = board(5, s), lab = [{ t: 'N', x: 2 * s + 6, y: 2 * s + 15 }];
        for (const [dx, dy] of [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]) st.push(circlePts((2 + dx) * s + s / 2, (2 + dy) * s + s / 2, 4, 0, 6.3));
        st.push(...arrow(2 * s + s / 2, 2 * s + s / 2, 2 * s + s / 2, 0 * s + s / 2 + 4), quick([[2 * s + s / 2, s / 2], [3 * s + s / 2 - 4, s / 2]]));
        return { w: 5 * s + 4, h: 5 * s + 4, strokes: st, labels: lab };
      },
    }),
    () => ({ // how many chess games
      lines: [`20 first moves`, `400 after one move each`, `≈ 10¹²⁰ possible games`],
      fig: () => {
        const st = [circlePts(70, 8, 3, 0, 6.3)], lab = [{ t: '…', x: 130, y: 96 }];
        for (let i = 0; i < 5; i++) {
          const x = 14 + i * 28, y = 46;
          st.push(quick([[70, 11], [x, y - 3]]), circlePts(x, y, 2.5, 0, 6.3));
          for (let j = 0; j < 3; j++) { const x2 = x - 9 + j * 9; st.push(quick([[x, y + 3], [x2, 82]]), circlePts(x2, 84, 1.8, 0, 6.3)); }
        }
        return { w: 146, h: 100, strokes: st, labels: lab };
      },
    }),
    () => ({ // eight queens
      lines: [`8 queens, none attacking`, `92 solutions`],
      fig: () => {
        const s = 16, st = board(8, s), lab = [];
        [0, 4, 7, 5, 2, 6, 1, 3].forEach((c, r) => lab.push({ t: 'Q', x: c * s + 2, y: r * s + 11 }));
        return { w: 8 * s + 4, h: 8 * s + 4, strokes: st, labels: lab };
      },
    }),
  ];
  GENS.push(...MORE);
  const NORMAL_COUNT = GENS.length;
  GENS.push(...SKY);

  /* ---------- quotes: dealt from a shuffled deck so all 100 show before any repeats ---------- */
  const QUOTES = window.BOARD_QUOTES || [];
  let deck = [];
  function wrapWords(text, max) {
    const out = []; let line = '';
    for (const w of text.split(' ')) { if (line && (line + ' ' + w).length > max) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; }
    if (line) out.push(line);
    return out;
  }
  const QUOTE_GI = GENS.length;
  GENS.push(() => {
    if (!deck.length) { deck = QUOTES.map((_, i) => i); for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; } }
    const [q, who] = QUOTES[deck.pop()];
    return { lines: [...wrapWords(`“${q}”`, RI(24, 32)), `   — ${who}`], ink: pick(['#ece8dc', '#ece8dc', '#d9b96a', '#8fb4e8']), quote: true };
  });

  /* ---------- chalk characters in 3D: solid forms that turn, walk and shade themselves ---------- */
  // Each character is built from ellipsoids and boxes in its own space (x forward, y up, z to its side).
  const PITCH = 0.3, BG = '#0f1014', FUR = '#e8a070', SUN = '#d9b96a';
  const LIGHT = (() => { const v = [-0.45, 0.75, 0.5], n = Math.hypot(...v); return v.map(x => x / n); })();
  const m3 = (a, b) => { const o = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]); return o; };
  const mv = (a, v) => [a[0] * v[0] + a[1] * v[1] + a[2] * v[2], a[3] * v[0] + a[4] * v[1] + a[5] * v[2], a[6] * v[0] + a[7] * v[1] + a[8] * v[2]];
  const RX = t => { const c = Math.cos(t), s = Math.sin(t); return [1, 0, 0, 0, c, -s, 0, s, c]; };
  const RY = t => { const c = Math.cos(t), s = Math.sin(t); return [c, 0, -s, 0, 1, 0, s, 0, c]; };
  const RZ = t => { const c = Math.cos(t), s = Math.sin(t); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const n = Math.hypot(...a) || 1; return a.map(x => x / n); };
  const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  // build(add, group): add(part) for each piece; group(pivot, amp, phase) makes a limb that swings as it walks.
  function model(build, o = {}) {
    const parts = [], groups = [];
    const add = (t, c, r, opt = {}) => { const p = { t, c, r, ...opt }; const [rx = 0, ry = 0, rz = 0] = p.rot || []; p.R = m3(RZ(rz), m3(RY(ry), RX(rx))); p.seed = R(0, 100); p.i = parts.length; parts.push(p); return p; };
    const group = (p, amp, ph) => groups.push({ p, amp, ph }) - 1;
    build(add, group);
    // footprint for the ground shadow
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const p of parts) if (p.t !== 'o' && Math.max(...p.r) > 2.5) { x0 = Math.min(x0, p.c[0] - p.r[0]); x1 = Math.max(x1, p.c[0] + p.r[0]); z0 = Math.min(z0, p.c[2] - p.r[2]); z1 = Math.max(z1, p.c[2] + p.r[2]); }
    const shadow = { cx: (x0 + x1) / 2, rx: (x1 - x0) / 2 * 0.72, rz: Math.max(9, (z1 - z0) / 2 * 0.95) };
    return { parts, groups, shadow, rock: o.rock || 0, s: R(0.92, 1.06) };
  }
  function drawShadow(M, o, yaw, rev) { // a soft hatched patch on the ground under its feet
    const V = m3(RX(PITCH), RY(yaw)), sh = M.shadow, prj = (x, z) => { const w = mv(V, [x, 0, z]); return [o.ox + o.s * w[0], o.oy - o.s * w[1]]; };
    ctx.strokeStyle = o.rainbow || o.ink; ctx.lineWidth = 0.8;
    const ring = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; ring.push(prj(sh.cx + sh.rx * Math.cos(a), sh.rz * Math.sin(a))); }
    ctx.globalAlpha = BASE_ALPHA * o.life * 0.14; strokeTo(ring, rev);
    if (rev < 1) return;
    ctx.globalAlpha = BASE_ALPHA * o.life * 0.11; ctx.beginPath();
    for (let k = -0.75; k <= 0.76; k += 0.25) { const w = Math.sqrt(1 - k * k) * sh.rx * (1 - Math.abs(k) * 0.12), A = prj(sh.cx - w, k * sh.rz), B2 = prj(sh.cx + w, k * sh.rz); ctx.moveTo(A[0], A[1]); ctx.lineTo(B2[0], B2[1]); }
    ctx.stroke();
  }
  // both sides at once: f gets +1 (near side) then -1
  const both = f => { f(1); f(-1); };

  function pose(M, walk, gait, yaw) {
    const Vy = m3(RY(yaw), RX(M.rock ? Math.sin(walk) * M.rock * gait : 0)), V = m3(RX(PITCH), Vy);
    const bob = Math.abs(Math.sin(walk)) * 2 * gait;
    const G = M.groups.map(g => ({ p: g.p, Z: RZ(Math.sin(walk + g.ph) * g.amp * gait) }));
    return M.parts.map(p => {
      let c = p.c, Rm = p.R;
      if (p.g != null) { const q = G[p.g], d = mv(q.Z, [c[0] - q.p[0], c[1] - q.p[1], c[2] - q.p[2]]); c = [q.p[0] + d[0], q.p[1] + d[1], q.p[2] + d[2]]; Rm = m3(q.Z, Rm); }
      const cb = [c[0], c[1] + bob, c[2]];
      return { p, c: mv(V, cb), z: mv(Vy, cb)[2], R: m3(V, Rm) };
    }).sort((a, b) => a.z - b.z); // far pieces first, near ones painted over them
  }

  function polyPath(pts) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); }

  const inPoly = (pt, g) => { // point inside a projected outline (bounding box first, it's cheap)
    if (pt[0] < g.bx0 || pt[0] > g.bx1 || pt[1] < g.by0 || pt[1] > g.by1) return false;
    let c = false; const q = g.sil;
    for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > pt[1]) !== (q[j][1] > pt[1]) && pt[0] < (q[j][0] - q[i][0]) * (pt[1] - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) c = !c;
    return c;
  };
  function geomE(P, o) {
    const p = P.p, Rm = P.R, c = P.c, s = o.s;
    let r = p.r; if (p.eye && o.blink) r = [r[0], r[1] * 0.12, r[2]];
    const toS = q => { const w = mv(Rm, q); return [o.ox + s * (c[0] + w[0]), o.oy - s * (c[1] + w[1])]; };
    // outline: where the surface turns away from view
    const d = [Rm[6], Rm[7], Rm[8]], n = [d[0] / (r[0] * r[0]), d[1] / (r[1] * r[1]), d[2] / (r[2] * r[2])];
    const u = unit(Math.abs(n[0]) < 0.9 * Math.hypot(...n) ? cross(n, [1, 0, 0]) : cross(n, [0, 1, 0])), v = unit(cross(n, u));
    const N = 44, sil = [], big = Math.max(...r) > 4;
    let bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
    for (let i = 0; i <= N; i++) {
      const a = i / N * TAU, w = [0, 1, 2].map(k => u[k] * Math.cos(a) + v[k] * Math.sin(a));
      const k = 1 / Math.hypot(w[0] / r[0], w[1] / r[1], w[2] / r[2]), pt = toS(w.map(x => x * k)), j = big ? Math.sin(i * 1.7 + p.seed) * 0.35 : 0;
      const q = [pt[0] + j, pt[1] + j * 0.7]; sil.push(q);
      bx0 = Math.min(bx0, q[0]); bx1 = Math.max(bx1, q[0]); by0 = Math.min(by0, q[1]); by1 = Math.max(by1, q[1]);
    }
    return { P, p, r, Rm, toS, sil, big, bx0, bx1, by0, by1, z: P.z, rev: o.revOf(p) };
  }
  // others: pieces fused with this one (their outlines hide each other's edges; nearer ones hide shading)
  function renderE(g, o, others = []) {
    const { p, r, Rm, toS, sil, big } = g, s = o.s, ink = o.rainbow || p.ink || o.ink;
    if (g.rev <= 0) return;
    if (p.solid) { polyPath(sil); ctx.globalAlpha = BASE_ALPHA * o.life * g.rev; ctx.fillStyle = ink; ctx.fill(); return; }
    ctx.strokeStyle = ink;
    const runs = (pts, hide) => { let run = []; const flush = () => { if (run.length > 1) { ctx.beginPath(); ctx.moveTo(run[0][0], run[0][1]); for (const q of run) ctx.lineTo(q[0], q[1]); ctx.stroke(); } run = []; };
      for (const q of pts) { if (q && !hide(q)) run.push(q); else flush(); } flush(); };
    ctx.globalAlpha = BASE_ALPHA * o.life * (p.a ?? 1) * (others.length ? g.rev : 1); ctx.lineWidth = p.lw || 1.6;
    if (others.length) runs(sil, q => others.some(h => h.rev > 0 && inPoly(q, h)));
    else strokeTo(sil, g.rev);
    if (g.rev < 1 || !big || p.rings === false) return;
    const front = others.filter(h => h.z > g.z);
    const ax = p.ax ?? r.indexOf(Math.max(...r)), a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
    const sec = (h, keep) => {
      const rr = Math.sqrt(1 - h * h), M2 = 32, pts = [];
      for (let i = 0; i <= M2; i++) {
        const a = i / M2 * TAU, q = [0, 0, 0]; q[ax] = r[ax] * h; q[a1] = r[a1] * rr * Math.cos(a); q[a2] = r[a2] * rr * Math.sin(a);
        const ql = [q[0] / (r[0] * r[0]), q[1] / (r[1] * r[1]), q[2] / (r[2] * r[2])], nw = unit(mv(Rm, ql));
        pts.push(nw[2] > 0.08 && keep(nw, unit(ql)) ? toS(q) : null);
      }
      runs(pts, q => front.some(f => inPoly(q, f)));
    };
    if (p.mark) { ctx.lineWidth = 1; ctx.globalAlpha = BASE_ALPHA * o.life * 0.55; sec(0, () => true); }
    ctx.lineWidth = 0.85; ctx.globalAlpha = BASE_ALPHA * o.life * 0.42;
    const step = 3.1 / (r[ax] * s);
    for (let h = -0.92 + step * 0.5; h < 0.92; h += step) sec(h, (nw, nl) => (p.dark && dot3(nl, p.dark) > 0.25) || dot3(nw, LIGHT) < -0.12);
  }

  const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]];
  function drawB(P, o) {
    const p = P.p, Rm = P.R, c = P.c, s = o.s, r = p.r, ink = o.rainbow || p.ink || o.ink;
    const toS = q => { const w = mv(Rm, q); return [o.ox + s * (c[0] + w[0]), o.oy - s * (c[1] + w[1])]; };
    for (const [a, sg] of FACES) {
      const nl = [0, 0, 0]; nl[a] = sg; const nw = mv(Rm, nl);
      if (nw[2] <= 0.02) continue;
      const b = (a + 1) % 3, cc = (a + 2) % 3, corner = (x, y) => { const q = [0, 0, 0]; q[a] = r[a] * sg; q[b] = r[b] * x; q[cc] = r[cc] * y; return toS(q); };
      const quad = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
      polyPath(quad); ctx.globalAlpha = o.life * o.rev; ctx.fillStyle = BG; ctx.fill();
      ctx.strokeStyle = ink; ctx.globalAlpha = BASE_ALPHA * o.life; ctx.lineWidth = p.lw || 1.6;
      strokeTo([...quad, quad[0]], o.rev);
      const l = dot3(nw, LIGHT);
      if (o.rev < 1 || l > 0.3) continue;
      const len = Math.hypot(quad[1][0] - quad[0][0], quad[1][1] - quad[0][1]), gap = l < -0.1 ? 3 : 6;
      ctx.lineWidth = 0.85; ctx.globalAlpha = BASE_ALPHA * o.life * 0.42; ctx.beginPath();
      for (let t = gap / len / 2; t < 1; t += gap / Math.max(len, 1)) {
        const A = [quad[0][0] + (quad[1][0] - quad[0][0]) * t, quad[0][1] + (quad[1][1] - quad[0][1]) * t];
        const Bp = [quad[3][0] + (quad[2][0] - quad[3][0]) * t, quad[3][1] + (quad[2][1] - quad[3][1]) * t];
        ctx.moveTo(A[0], A[1]); ctx.lineTo(Bp[0], Bp[1]);
      }
      ctx.stroke();
    }
  }

  function drawOrb(P, o, now) { // the glowing light of Sol
    const x = o.ox + o.s * P.c[0], y = o.oy - o.s * P.c[1], r = P.p.r[0] * o.s;
    ctx.strokeStyle = o.rainbow || SUN; ctx.lineWidth = 1.6; ctx.globalAlpha = BASE_ALPHA * o.life * o.rev;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU * o.rev); ctx.stroke();
    if (o.rev < 1) return;
    ctx.lineWidth = 1; ctx.globalAlpha = BASE_ALPHA * o.life * 0.35; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, TAU); ctx.stroke();
    ctx.globalAlpha = BASE_ALPHA * o.life * 0.9; ctx.lineWidth = 1.2; ctx.beginPath();
    const spin = now / 2600;
    for (let i = 0; i < 12; i++) { const a = spin + i / 12 * TAU, r2 = r + (i % 2 ? 9 : 13) + Math.sin(now / 300 + i) * 1.2; ctx.moveTo(x + (r + 8) * Math.cos(a) * 0.82, y + (r + 8) * Math.sin(a) * 0.82); ctx.lineTo(x + r2 * Math.cos(a), y + r2 * Math.sin(a)); }
    ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.45, spin * 3, spin * 3 + 4.5); ctx.stroke();
  }

  function draw3d(it, e, life, now) {
    const M = it.model, gait = it.sp ?? 0;
    const o = { ox: it.mox, oy: it.moy, s: M.s, life, ink: it.ink, rainbow: it.rainbowInk, blink: now % it.blinkP < 140,
      revOf: p => Math.min(1, Math.max(0, (e - it.m3t - p.i * 110) / 380)) };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const r0 = o.revOf({ i: 0 }); if (r0 > 0 && M.shadow) drawShadow(M, o, it.yaw, r0);
    // pieces sharing a `u` are one solid: drawn together at the depth of their nearest piece
    const list = [], fused = {};
    for (const P of pose(M, it.walk || 0, gait, it.yaw)) {
      if (P.p.u != null) { const f = fused[P.p.u], v = P.p.r[0] * P.p.r[1] * P.p.r[2]; if (f) { f.P.push(P); if (v > f.v) { f.v = v; f.z = P.z; } } else list.push(fused[P.p.u] = { P: [P], z: P.z, v }); } // a fused solid sits at the depth of its biggest piece
      else list.push({ P: [P], z: P.z });
    }
    list.sort((a, b) => a.z - b.z);
    for (const L of list) {
      if (L.P.length > 1) {
        const G = L.P.map(P => geomE(P, o));
        for (const g of G) if (g.rev > 0) { polyPath(g.sil); ctx.globalAlpha = life * g.rev; ctx.fillStyle = BG; ctx.fill(); }
        G.forEach(g => renderE(g, o, G.filter(h => h !== g)));
        continue;
      }
      const P = L.P[0];
      o.rev = o.revOf(P.p);
      if (o.rev <= 0) continue;
      if (P.p.t === 'e') { const g = geomE(P, o); if (!P.p.solid) { polyPath(g.sil); ctx.globalAlpha = life * g.rev; ctx.fillStyle = BG; ctx.fill(); } renderE(g, o); }
      else if (P.p.t === 'b') drawB(P, o); else drawOrb(P, o, now);
    }
    ctx.lineWidth = 1.7;
  }

  const WHITE = '#ece8dc', SHINE = '#ffffff';
  // a glint on an eye, a visor or a button: a tiny solid dot that sells the roundness
  const glint = (add, c, k = 0.55) => add('e', c, [k, k, k], { eye: true, solid: true, ink: SHINE });
  const CHARS = [
    // Dawn, the little fox from The Last Sol, carrying the last light of Sol.
    () => ({ lines: ['Dawn'], char: true, ink: FUR, model: () => model((add, group) => {
      const SOCK = '#a8603e';
      add('e', [-3, 35, 0], [24, 11.5, 11], { rot: [0, 0, 0.06], u: 'b' });
      add('e', [17, 37, 0], [12, 13, 10.5], { dark: [0, -1, 0], u: 'b' });
      add('e', [24, 37, 0], [6.5, 10, 7.5], { ink: WHITE, u: 'b' }); // chest ruff
      add('e', [29, 47, 0], [7.5, 11, 7.5], { rot: [0, 0, -0.6], u: 'b' });
      add('e', [38, 56, 0], [10.5, 9.5, 9], { u: 'b' });
      both(z => add('e', [36, 51, 6.2 * z], [6.5, 5, 3.6], { ink: WHITE, rot: [0, 0, -0.3], u: 'b' })); // cheek fluff
      add('e', [49, 52.5, 0], [10, 4.2, 4.4], { rot: [0, 0, -0.15], u: 'b' });
      add('e', [47, 50.3, 0], [8.5, 2.4, 3.8], { rot: [0, 0, -0.12], ink: WHITE, u: 'b' }); // white muzzle
      add('e', [58.6, 51.4, 0], [2, 1.9, 2], { solid: true });
      both(z => {
        add('e', [33.5, 69, 5 * z], [4, 9.5, 2], { rot: [-0.3 * z, 0, 0.16] });
        add('e', [34.6, 68, 5.9 * z], [2, 6, 0.8], { rot: [-0.3 * z, 0, 0.16], ink: WHITE, lw: 1 });
        add('e', [45, 59, 6 * z], [2.5, 2.5, 1.4], { eye: true }); add('e', [46.6, 59.2, 7 * z], [1.3, 1.5, 0.8], { eye: true, solid: true });
        glint(add, [47.3, 60.1, 7.6 * z], 0.5);
      });
      const tail = group([-25, 37, 0], 0.14, 0.5);
      add('e', [-37, 34, 0], [13, 8, 8], { rot: [0, 0, 0.3], g: tail, u: 't' });
      add('e', [-50, 30, 0], [11, 9.5, 9.5], { rot: [0, 0, 0.25], g: tail, u: 't' });
      add('e', [-62, 27, 0], [7, 6.8, 6.8], { rot: [0, 0, 0.2], g: tail, ink: WHITE, u: 't' });
      both(z => {
        const f = group([19, 30, 6 * z], 0.38, z > 0 ? 0 : Math.PI), h = group([-20, 30, 6 * z], 0.38, z > 0 ? Math.PI : 0);
        add('e', [19, 21, 6 * z], [3.8, 11, 3.5], { g: f, dark: [0, -1, 0], u: 'f' + z });
        add('e', [20, 9, 6 * z], [2.5, 7.5, 2.5], { g: f, ink: SOCK, u: 'f' + z }); add('e', [21.5, 2.6, 6 * z], [4.4, 2.3, 3.3], { g: f, ink: SOCK, u: 'f' + z });
        add('e', [-20, 25, 6 * z], [7.5, 9.5, 4.6], { g: h, u: 'h' + z });
        add('e', [-22, 11, 6 * z], [2.6, 8.5, 2.6], { g: h, ink: SOCK, rot: [0, 0, -0.1], u: 'h' + z }); add('e', [-20, 2.6, 6 * z], [4.4, 2.3, 3.3], { g: h, ink: SOCK, u: 'h' + z });
      });
      add('o', [60, 74, 0], [6, 6, 6]);
    }) }),

    // A friendly zombie from Porch Panic!, arms out, shuffling along in a torn shirt and jeans.
    () => ({ lines: ['Porch Panic!'], char: true, ink: '#9fd6a8', model: () => model((add, group) => {
      const SHIRT = '#d98a7a', JEANS = '#8fa8d8', BELT = '#c9a45c';
      add('e', [0, 45, 0], [9, 6.5, 11], { ink: JEANS, u: 'b' });
      add('e', [0, 50, 0], [9.6, 1.3, 11.6], { ink: BELT, u: 'b' });
      add('e', [1, 63, 0], [9.5, 15, 12.5], { ink: SHIRT, u: 'b' });
      add('e', [-2, 56, 4], [6, 4, 9], { ink: SHIRT, rot: [0.4, 0, 0.3], u: 'b' }); // torn flap
      both(z => add('e', [6, 76.5, 4.5 * z], [3.2, 2.4, 3.6], { ink: SHIRT, rot: [0.5 * z, 0, 0], u: 'b' })); // collar
      add('e', [3, 80, 0], [4.2, 4.5, 4.2], { u: 'h' });
      add('e', [4, 91, 0], [11, 12.5, 11], { rot: [0.12, 0, 0], u: 'h' });
      for (const [x, z, t] of [[-6, 4, 0.7], [-1, -3, 0.25], [3, 3, -0.1], [-4, -6, 0.5], [6, -1, -0.45], [0, 7, 0.1]]) add('e', [x, 102, z + 1], [1.4, 3.2, 1.4], { rot: [z * 0.12, 0, t], u: 'h' });
      both(z => add('e', [2, 90, 11.5 * z], [2.8, 4, 1.8], { u: 'h' }));
      add('e', [15.3, 89, 1.2], [1.8, 2.2, 1.6], { u: 'h' }); // nose
      add('e', [12.6, 93, 4.6], [2, 3.8, 3.8], { eye: true }); add('e', [14.3, 93, 5], [1, 1.7, 1.7], { eye: true, solid: true }); glint(add, [14.9, 94, 5.6], 0.45);
      add('e', [12.8, 94, -4], [1.8, 2.4, 2.4], { eye: true }); add('e', [14.3, 94, -4.1], [0.9, 1, 1], { eye: true, solid: true });
      add('e', [13.6, 84, 1], [1.1, 1.3, 4.4], { solid: true });
      both(z => add('e', [14.4, 84.7, 1 + 1.6 * z], [0.5, 0.8, 0.7], { solid: true, ink: WHITE })); // two teeth
      both(z => {
        const leg = group([0, 42, 5 * z], 0.34, z > 0 ? 0 : Math.PI), arm = group([2, 74, 13 * z], 0.08, z > 0 ? Math.PI : 0);
        add('e', [0, 32, 5 * z], [5, 11, 5], { g: leg, ink: JEANS, u: 'l' + z });
        add('e', [0, 21.5, 5 * z], [5.3, 1.6, 5.3], { g: leg, ink: JEANS, rot: [0, 0, 0.25], u: 'l' + z }); // ragged hem
        add('e', [0, 13, 5 * z], [3.4, 9, 3.4], { g: leg, u: 'l' + z });
        add('e', [4, 3.2, 5 * z], [7.5, 3.2, 4.4], { g: leg, ink: WHITE, u: 'l' + z });
        add('e', [10, 73.5, 13 * z], [8, 4.4, 4.4], { g: arm, ink: SHIRT, u: 'a' + z });
        add('e', [22, 72.5, 13 * z], [8, 3.1, 3.1], { g: arm, u: 'a' + z });
        add('e', [31, 72, 13 * z], [3.6, 2.6, 3.6], { g: arm, u: 'a' + z });
        for (const k of [-1, 0, 1]) add('e', [35.5, 72 - 0.4 * k, 13 * z + 1.6 * k], [2.4, 0.9, 0.9], { g: arm, rot: [0, -0.2 * k, -0.15], u: 'a' + z });
      });
    }) }),

    // An astronaut out for a moonwalk.
    () => ({ lines: ['Astro'], char: true, ink: '#8fb4e8', model: () => model((add, group) => {
      add('b', [-15, 62, 0], [5, 14, 11]);
      add('b', [-11.5, 66, -6], [1.2, 6, 3], { lw: 1.2 });
      add('e', [-17, 82, 7], [0.7, 6, 0.7]); add('e', [-17, 88.5, 7], [1.6, 1.6, 1.6], { solid: true, ink: SUN });
      add('e', [0, 46, 0], [10, 6, 12], { u: 'b' });
      add('e', [0, 49, 0], [10.6, 1.6, 12.6], { u: 'b', ink: SUN });
      add('e', [0, 63, 0], [12, 16, 14], { u: 'b' });
      add('b', [12, 66, 0], [1.6, 4.6, 6], { lw: 1.3 });
      for (const [z, ink] of [[-3, '#e07a7a'], [0, '#9fd6a8'], [3, SUN]]) add('e', [13.8, 67.5, z], [0.6, 1.1, 1.1], { solid: true, ink });
      add('e', [0, 78, 0], [10.5, 2.8, 11.5], { u: 'b', ink: WHITE });
      add('e', [1, 92, 0], [14, 14, 14]);
      add('e', [9.5, 92, 0], [6.5, 8.5, 10.5], { dark: [1, 0, 0], ink: SUN });
      add('e', [15.2, 96.5, 4.2], [0.5, 2.4, 1], { solid: true, ink: SHINE, rot: [0.5, 0, 0] });
      glint(add, [15.6, 92.5, 6], 0.6);
      both(z => {
        const leg = group([0, 46, 6 * z], 0.34, z > 0 ? 0 : Math.PI), arm = group([0, 74, 15 * z], 0.34, z > 0 ? Math.PI : 0);
        add('e', [0, 34, 6 * z], [6, 11, 6], { g: leg, u: 'l' + z });
        add('e', [0, 23, 6 * z], [6.4, 1.6, 6.4], { g: leg, u: 'l' + z });
        add('e', [0, 15, 6 * z], [5.6, 9, 5.6], { g: leg, u: 'l' + z });
        add('e', [3, 4.5, 6 * z], [8.5, 4.5, 6.2], { g: leg, ink: WHITE, u: 'l' + z });
        add('e', [3, 1.4, 6 * z], [8.9, 1.2, 6.5], { g: leg, ink: WHITE, u: 'l' + z });
        add('e', [0, 66, 16 * z], [4.8, 8, 4.8], { g: arm, u: 'a' + z });
        add('e', [0, 58, 16.3 * z], [5.1, 1.5, 5.1], { g: arm, u: 'a' + z });
        add('e', [0, 52, 16.5 * z], [4.4, 6, 4.4], { g: arm, u: 'a' + z });
        add('e', [0, 46.5, 16.7 * z], [4.9, 1.2, 4.9], { g: arm, ink: WHITE, u: 'a' + z });
        add('e', [0.5, 42.5, 16.8 * z], [4.2, 4, 4.2], { g: arm, ink: WHITE, u: 'a' + z });
      });
    }) }),

    // Bolt, a friendly retro robot.
    () => ({ lines: ['Bolt'], char: true, model: () => model((add, group) => {
      const RED = '#e07a7a', GRN = '#9fd6a8';
      add('b', [0, 60, 0], [11, 16, 14]);
      add('e', [11.6, 65, 0], [1.2, 5.5, 5.5]);
      add('e', [12.3, 66.5, 0.8], [0.4, 3.4, 0.5], { solid: true, rot: [0.7, 0, 0] });
      for (const [z, ink] of [[-6, RED], [-2, GRN], [2, SUN], [6, GRN]]) add('e', [11.5, 53, z], [0.6, 1.2, 1.2], { solid: true, ink });
      add('b', [11.4, 48.5, 0], [0.4, 1.4, 8], { lw: 1.1 });
      add('e', [0, 78, 0], [4.5, 1.6, 4.5]); add('e', [0, 81, 0], [3.6, 1.6, 3.6]);
      add('b', [0, 93, 0], [10, 10, 12]);
      add('e', [0, 108, 0], [0.9, 5, 0.9]); add('e', [0, 115, 0], [2.6, 2.6, 2.6], { solid: true, ink: RED });
      add('b', [10.6, 85.5, 0], [0.5, 2, 7], { lw: 1.1 });
      for (const z of [-4.5, -1.5, 1.5, 4.5]) add('e', [11, 85.5, z], [0.3, 1.5, 0.35], { solid: true });
      both(z => {
        add('e', [10.5, 95, 4.8 * z], [1.4, 3.4, 3.4], { eye: true }); add('e', [11.6, 95, 4.8 * z], [0.6, 1.5, 1.5], { eye: true, solid: true });
        glint(add, [12.1, 96.2, 5.6 * z], 0.45);
        add('e', [0, 93, 12.8 * z], [3.2, 3.2, 1.4]); add('e', [0, 93, 14 * z], [1.4, 1.4, 0.8], { solid: true });
      });
      both(z => {
        const leg = group([0, 44, 6 * z], 0.3, z > 0 ? 0 : Math.PI), arm = group([0, 72, 16 * z], 0.3, z > 0 ? Math.PI : 0);
        add('b', [0, 33, 6 * z], [3.2, 9, 3.2], { g: leg }); add('e', [0, 22.5, 6 * z], [3.8, 3.8, 3.8], { g: leg });
        add('b', [0, 12, 6 * z], [3.5, 7.5, 3.5], { g: leg }); add('b', [3, 3, 6 * z], [7.5, 3, 5], { g: leg });
        add('e', [0, 72, 16.5 * z], [4.4, 4.4, 4.4], { g: arm }); add('b', [0, 63.5, 17 * z], [2.4, 5, 2.4], { g: arm });
        add('e', [0, 57, 17 * z], [3, 3, 3], { g: arm }); add('b', [0, 51, 17 * z], [2.4, 4.5, 2.4], { g: arm });
        add('b', [1.6, 44, 17 * z], [0.9, 3, 2], { g: arm, rot: [0, 0, -0.3] }); add('b', [-1.6, 44, 17 * z], [0.9, 3, 2], { g: arm, rot: [0, 0, 0.3] });
      });
    }) }),

    // Mochi, a tabby cat on a stroll.
    () => ({ lines: ['Mochi'], char: true, model: () => model((add, group) => {
      add('e', [0, 30, 0], [22, 9.5, 10], { u: 'b' });
      add('e', [-16, 31, 0], [10, 11, 9.5], { u: 'b' });
      add('e', [16, 32, 0], [10, 11, 9], { dark: [0, -1, 0], u: 'b' });
      add('e', [3, 25, 0], [16, 5, 8.6], { ink: WHITE, u: 'b' });
      for (const x of [-9, -1, 7]) add('e', [x, 31, 0], [1.4, 9.9, 10.4], { rot: [0, 0, 0.15], u: 'b' }); // tabby stripes
      add('e', [30, 47, 0], [10.5, 9.5, 10.5], { u: 'b' });
      both(z => add('e', [33, 43, 5 * z], [6, 5, 5], { u: 'b' }));
      add('e', [38.5, 43.5, 0], [4, 3.2, 4.5], { ink: WHITE, u: 'b' });
      both(z => {
        add('e', [28, 58, 5.5 * z], [3.6, 7.2, 1.8], { rot: [-0.3 * z, 0, 0.1] });
        add('e', [28.8, 57, 6.1 * z], [1.8, 4.6, 0.8], { rot: [-0.3 * z, 0, 0.1], ink: WHITE, lw: 1 });
        add('e', [38.2, 48.5, 4 * z], [1.6, 2.8, 2.6], { eye: true }); add('e', [39.4, 48.5, 4.3 * z], [0.6, 2.2, 0.6], { eye: true, solid: true });
        glint(add, [39.7, 49.6, 4.9 * z], 0.4);
        for (const t of [-0.12, 0.08]) add('e', [44, 44 + t * 10, 6 * z], [7, 0.22, 0.22], { solid: true, ink: WHITE, rot: [0, -0.45 * z, t] }); // whiskers
      });
      add('e', [42.4, 45, 0], [1.2, 1, 1.4], { solid: true, ink: '#e8a0a8' });
      const tail = group([-24, 34, 0], 0.2, 0.8);
      add('e', [-30, 42, 0], [3, 9.5, 3], { rot: [0, 0, 0.5], g: tail, u: 't' }); add('e', [-34, 57, 0], [3, 8, 3], { rot: [0, 0, -0.1], g: tail, u: 't' });
      add('e', [-31, 69, 0], [3, 6, 3], { rot: [0, 0, -0.6], g: tail, u: 't' }); add('e', [-29.5, 59, 0], [3.3, 1, 3.3], { rot: [0, 0, -0.1], g: tail, u: 't' });
      both(z => {
        const f = group([18, 26, 5 * z], 0.38, z > 0 ? 0 : Math.PI), h = group([-18, 26, 5 * z], 0.38, z > 0 ? Math.PI : 0);
        add('e', [18, 14, 5 * z], [2.8, 11, 2.8], { g: f, u: 'f' + z }); add('e', [19.5, 2.6, 5 * z], [3.9, 2.2, 3.2], { g: f, ink: WHITE, u: 'f' + z });
        add('e', [-18, 22, 5 * z], [6, 8, 4], { g: h, u: 'h' + z }); add('e', [-19, 9, 5 * z], [2.6, 8, 2.6], { g: h, u: 'h' + z }); add('e', [-18, 2.6, 5 * z], [3.9, 2.2, 3.2], { g: h, ink: WHITE, u: 'h' + z });
      });
    }) }),

    // Pip, a penguin waddling along.
    () => ({ lines: ['Pip'], char: true, ink: '#8fb4e8', model: () => model((add, group) => {
      add('e', [0, 30, 0], [16, 26, 15], { dark: [-1, 0, 0], u: 'b' });
      add('e', [7, 27, 0], [10, 20, 11.5], { ink: WHITE, rings: false }); // white belly
      add('e', [2, 62, 0], [11, 11, 11], { dark: [-0.6, 0.8, 0], u: 'b' });
      add('e', [7.5, 59.5, 0], [5, 5.5, 7.5], { ink: WHITE, rings: false }); // white face
      for (const [x, t] of [[-1, 0.3], [1, 0], [3, -0.3]]) add('e', [x, 74, 0], [1, 4, 1], { rot: [0, 0, t] });
      add('e', [15, 61, 0], [6, 1.7, 2.2], { ink: FUR, rot: [0, 0, -0.1] });
      add('e', [13.5, 58.7, 0], [4.4, 1, 1.8], { ink: '#c07850', rot: [0, 0, -0.05] });
      both(z => {
        add('e', [8, 64.5, 6.5 * z], [1.7, 2.5, 2.5], { eye: true }); add('e', [9.3, 64.5, 7.1 * z], [0.8, 1.2, 1.2], { eye: true, solid: true });
        glint(add, [9.7, 65.4, 7.6 * z], 0.4);
        add('e', [7, 57, 9 * z], [2.6, 2, 1.4], { ink: '#e8a0a8', solid: true, a: 0.5 });
      });
      both(z => {
        const fl = group([0, 46, 15 * z], 0.25, z > 0 ? 0 : Math.PI), ft = group([2, 4, 6 * z], 0.25, z > 0 ? Math.PI : 0);
        add('e', [-2, 32, 15.5 * z], [4, 15, 2], { rot: [0.12 * z, 0, 0.2], g: fl, dark: [0, 0, z] });
        add('e', [4, 1.6, 6 * z], [5, 1.6, 3.6], { ink: FUR, g: ft, u: 'ft' + z });
        for (const k of [-1, 0, 1]) add('e', [8.5, 1.4, 6 * z + 2.2 * k], [2.4, 1.2, 1.2], { ink: FUR, g: ft, rot: [0, -0.4 * k, 0], u: 'ft' + z });
      });
    }, { rock: 0.08 }) }),
  ];
  const CHAR_START = GENS.length;
  GENS.push(...CHARS);

  /* ---------- a chalk chessboard that plays a famous game by itself ---------- */
  const CHESS_GAMES = [
    { name: 'The Opera Game · Morphy, 1858', result: '1–0',
      uci: 'e2e4 e7e5 g1f3 d7d6 d2d4 c8g4 d4e5 g4f3 d1f3 d6e5 f1c4 g8f6 f3b3 d8e7 b1c3 c7c6 c1g5 b7b5 c3b5 c6b5 c4b5 b8d7 e1c1 a8d8 d1d7 d8d7 h1d1 e7e6 b5d7 f6d7 b3b8 d7b8 d1d8',
      san: 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#' },
    { name: 'The Immortal Game · Anderssen, 1851', result: '1–0',
      uci: 'e2e4 e7e5 f2f4 e5f4 f1c4 d8h4 e1f1 b7b5 c4b5 g8f6 g1f3 h4h6 d2d3 f6h5 f3h4 h6g5 h4f5 c7c6 g2g4 h5f6 h1g1 c6b5 h2h4 g5g6 h4h5 g6g5 d1f3 f6g8 c1f4 g5f6 b1c3 f8c5 c3d5 f6b2 f4d6 c5g1 e4e5 b2a1 f1e2 b8a6 f5g7 e8d8 f3f6 g8f6 d6e7',
      san: 'e4 e5 f4 exf4 Bc4 Qh4+ Kf1 b5 Bxb5 Nf6 Nf3 Qh6 d3 Nh5 Nh4 Qg5 Nf5 c6 g4 Nf6 Rg1 cxb5 h4 Qg6 h5 Qg5 Qf3 Ng8 Bxf4 Qf6 Nc3 Bc5 Nd5 Qxb2 Bd6 Bxg1 e5 Qxa1+ Ke2 Na6 Nxg7+ Kd8 Qf6+ Nxf6 Be7#' },
    { name: 'Réti vs. Tartakower, 1910', result: '1–0',
      uci: 'e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 g8f6 d1d3 e7e5 d4e5 d8a5 c1d2 a5e5 e1c1 f6e4 d3d8 e8d8 d2g5 d8c7 g5d8',
      san: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Qd3 e5 dxe5 Qa5+ Bd2 Qxe5 O-O-O Nxe4 Qd8+ Kxd8 Bg5+ Kc7 Bd8#' },
    { name: "Légal's Mate · Paris, 1750", result: '1–0',
      uci: 'e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 b1c3 g7g6 f3e5 g4d1 c4f7 e8e7 c3d5',
      san: 'e4 e5 Nf3 d6 Bc4 Bg4 Nc3 g6 Nxe5 Bxd1 Bxf7+ Ke7 Nd5#' },
  ];
  const START_POS = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR'; // a8 first, rank by rank
  const sqIdx = s => (8 - +s[1]) * 8 + (s.charCodeAt(0) - 97);
  // every position of the game, plus each move as the pieces that slide (castling moves the rook too)
  function chessFrames(g) {
    const ms = g.uci.split(' '), pos = [START_POS.split('')], moves = [];
    for (const m of ms) {
      const b = pos[pos.length - 1].slice(), f = sqIdx(m.slice(0, 2)), t = sqIdx(m.slice(2, 4)), slides = [[f, t, b[f]]];
      const cap = b[t] !== '.' ? [t, b[t]] : null;
      if ('Kk'.includes(b[f]) && Math.abs(f - t) === 2) { const kside = t > f, rf = kside ? f + 3 : f - 4, rt = kside ? f + 1 : f - 1; slides.push([rf, rt, b[rf]]); b[rt] = b[rf]; b[rf] = '.'; }
      b[t] = b[f]; b[f] = '.';
      pos.push(b); moves.push({ slides, cap });
    }
    return { pos, moves, san: g.san.split(' ') };
  }
  const GLYPH = { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙', k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const MOVE_MS = 1700, SLIDE_MS = 600;
  function drawChess(it, e, life) {
    const C = it.chess, { sq, x0, y0 } = C, F = C.frames, ease = u => u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
    const since = e - C.t0;
    if (since < 0) return;
    const k = Math.min(F.moves.length, Math.max(0, Math.floor((since - 900) / MOVE_MS) + 1)); // moves begun
    const u = k ? Math.min(1, (since - 900 - (k - 1) * MOVE_MS) / SLIDE_MS) : 1, mv = k ? F.moves[k - 1] : null, before = k ? F.pos[k - 1] : F.pos[0];
    const appear = Math.min(1, since / 700), ink = it.rainbowInk || it.ink;
    const cx = i => x0 + (i % 8) * sq + sq / 2, cy = i => y0 + Math.floor(i / 8) * sq + sq / 2;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = ink; ctx.strokeStyle = ink;
    if (mv) { // the last move's squares, lightly boxed
      ctx.globalAlpha = BASE_ALPHA * life * 0.5; ctx.lineWidth = 1.1;
      for (const s of [mv.slides[0][0], mv.slides[0][1]]) ctx.strokeRect(cx(s) - sq / 2 + 2.5, cy(s) - sq / 2 + 2.5, sq - 5, sq - 5);
    }
    ctx.font = `${(sq * 0.86).toFixed(1)}px "Segoe UI Symbol", "Noto Sans Symbols 2", "DejaVu Sans", serif`;
    const moving = new Set(mv ? mv.slides.map(s => s[0]) : []);
    for (let i = 0; i < 64; i++) {
      const p = before[i]; if (p === '.' || moving.has(i)) continue;
      let a = appear; if (mv && mv.cap && mv.cap[0] === i) a *= 1 - u; // the captured piece fades as the attacker lands
      if (a <= 0) continue;
      ctx.globalAlpha = BASE_ALPHA * life * a * 1.15; ctx.fillText(GLYPH[p] + '︎', cx(i), cy(i) + sq * 0.04);
    }
    if (mv) for (const [f, t, p] of mv.slides) {
      const v = ease(u), x = cx(f) + (cx(t) - cx(f)) * v, y = cy(f) + (cy(t) - cy(f)) * v - Math.sin(Math.PI * u) * sq * 0.35;
      ctx.globalAlpha = BASE_ALPHA * life * 1.15; ctx.fillText(GLYPH[p] + '︎', x, y + sq * 0.04);
    }
    // the move just played, written under the board
    ctx.font = `${(sq * 0.95).toFixed(1)}px ${FONT}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    if (k) {
      const n = Math.ceil(k / 2), txt = (k % 2 ? `${n}. ` : `${n}… `) + F.san[k - 1] + (k === F.moves.length && u >= 1 ? `   ${C.result}` : '');
      ctx.globalAlpha = BASE_ALPHA * life * Math.min(1, u * 3); ctx.fillText(txt, x0 + 2, y0 + 8 * sq + sq * 1.75);
    }
  }
  const CHESS_GI = GENS.length;
  let forcedGame = null;
  GENS.push(() => { const g = forcedGame || pick(CHESS_GAMES); forcedGame = null; return { lines: [g.name], chess: g }; });

  function drawMesh(it, e, life) {
    const m = it.mesh, ca = Math.cos(it.ang), sa = Math.sin(it.ang), ct = Math.cos(it.tilt), st = Math.sin(it.tilt);
    const pr = m.v.map(([x, y, z], i) => {
      const x1 = x * ca + z * sa, z1 = -x * sa + z * ca;
      const y2 = y * ct - z1 * st, z2 = y * st + z1 * ct;
      return [it.mx + x1 * it.ms + m.j[i][0], it.my - y2 * it.ms + m.j[i][1], z2];
    });
    m.P.forEach((poly, k) => {
      ctx.strokeStyle = it.rainbowInk || (m.ink && m.ink[k]) || it.meshInk;
      const pa = m.alpha ? m.alpha[k] : 1;
      const T = m.T[k]; if (T.t > e) return;
      const p = Math.min(1, (e - T.t) / T.d), segs = poly.length - 1, upto = p * segs;
      for (let i = 0; i < segs && i < upto; i++) {
        const a = pr[poly[i]], b = pr[poly[i + 1]], f = Math.min(1, upto - i);
        if (m.cull && a[2] + b[2] > 0) continue; // globe: hide the far side
        ctx.globalAlpha = BASE_ALPHA * life * pa * (m.cull ? 1 : 0.62 + 0.38 * (1 - (a[2] + b[2]) / 4)); // far side fainter
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f); ctx.stroke();
      }
    });
  }

  /* ---------- layout a problem as handwriting ---------- */
  const glyph = (ch, x, y, s, t) => ({ ch, x: x + R(-0.6, 0.6), y: y + R(-1.2, 1.2), s: s * R(0.93, 1.07), r: R(-0.07, 0.07), t });

  function writeLines(lines, size, clean) {
    ctx.font = `${size}px ${FONT}`;
    const glyphs = [], strikes = [];
    let t = 0, y = size, maxW = 0, lastX0 = 0, lastX1 = 0, lastY = 0;
    lines.forEach((line, li) => {
      let x = R(-3, 5) + (li > 0 && line.startsWith('=') ? R(8, 26) : 0);
      const x0 = x, slope = R(-0.03, 0.03);
      const digits = [...line].map((c, i) => (/\d/.test(c) && i > 0 ? i : -1)).filter(i => i >= 0);
      const oops = !clean && digits.length && Math.random() < 0.15 ? pick(digits) : -1;
      [...line].forEach((ch, i) => {
        if (i === oops) { // write the wrong digit, pause, cross it out, carry on
          const wrong = String((+ch + RI(1, 8)) % 10), w = ctx.measureText(wrong).width;
          glyphs.push(glyph(wrong, x, y + slope * x, size, t)); t += R(320, 650);
          strikes.push({ pts: wob([[x - 2, y + slope * x - size * 0.28], [x + w + 2, y + slope * x - size * 0.4]], 0.4), t }); t += R(160, 260);
          x += w + size * 0.22;
        }
        const w = ctx.measureText(ch).width;
        if (ch !== ' ') { glyphs.push(glyph(ch, x, y + slope * x, size, t)); t += R(50, 125) * (/[=+×−±]/.test(ch) ? 1.5 : 1); }
        else t += R(60, 140);
        x += w * R(0.96, 1.08);
      });
      maxW = Math.max(maxW, x); lastX0 = x0; lastX1 = x; lastY = y + slope * x;
      y += size * R(1.15, 1.35); t += R(280, 650);
    });
    return { glyphs, strikes, t, w: maxW, h: y - size * 0.7, lastX0, lastX1, lastY };
  }

  /* ---------- live items ---------- */
  let items = [];
  const target = () => W < 600 ? 3 : Math.max(4, Math.min(16, Math.round(W * H / 60000)));

  function occupied() {
    const rs = [];
    document.querySelectorAll('.card, .intro h1, .intro .sub, .intro .eyebrow, .devnote, header.top span, footer span').forEach(el => {
      const b = el.getBoundingClientRect();
      if (b.width && b.bottom > 0 && b.top < H) rs.push({ x: b.left - 10, y: b.top - 10, w: b.width + 20, h: b.height + 20 });
    });
    for (const it of items) rs.push({ x: it.x - 14, y: it.y - 14, w: it.w + 28, h: it.h + 28 });
    return rs;
  }
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  function makeItem(born, forceGi, at) {
    const live = new Set(items.map(i => i.g));
    const skyLive = items.some(i => i.g >= NORMAL_COUNT && i.g < QUOTE_GI);
    const quotesLive = items.filter(i => i.g === QUOTE_GI).length;
    const roll = Math.random();
    const charsLive = items.filter(i => i.g >= CHAR_START && i.g < CHESS_GI).length, chessLive = live.has(CHESS_GI);
    const kind = !chessLive && Math.random() < 0.06 ? 'chess' : !skyLive && roll < 0.14 ? 'sky' : charsLive < 2 && roll < 0.26 ? 'char' : QUOTES.length && quotesLive < 3 && roll < 0.5 ? 'quote' : 'math';
    const pool = GENS.map((_, i) => i).filter(i => kind === 'chess' ? i === CHESS_GI : kind === 'char' ? i >= CHAR_START && i < CHESS_GI : kind === 'quote' ? i === QUOTE_GI : kind === 'sky' ? i >= NORMAL_COUNT && i < QUOTE_GI : i < NORMAL_COUNT);
    const free = pool.filter(i => i === QUOTE_GI || !live.has(i));
    const gi = forceGi ?? pick(free.length ? free : pool);
    const gen = GENS[gi]();
    const size = gen.quote ? R(18, 23) : R(19, 28);
    const T = writeLines(gen.lines, size);
    const ink = gen.ink || pick(INKS), figInk = gen.ink ? ink : Math.random() < 0.35 ? pick(INKS) : ink;
    const strokes = T.strikes.map(s => ({ pts: s.pts, t: s.t, d: 160, ink }));
    const labels = [];
    let w = T.w, h = T.h, t = T.t;

    let charParts = null, charCx = 0, charBy = 0, charRock = 0;
    const tracks = []; let figAnim = null;
    if (gen.fig) {
      const fig = gen.fig(), right = T.w < 200 && Math.random() < 0.5;
      const fx = right ? T.w + R(16, 34) : R(0, 24), fy = right ? R(-12, 8) : T.h + R(8, 18);
      t += R(150, 450);
      for (const s of fig.strokes) {
        const pts = wob(s.map(([x, y]) => [x + fx, y + fy]), gen.char ? 0.3 : 0.55);
        let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
        const d = gen.char ? (s.q ? Math.max(18, len / 2.2) : Math.max(60, len / R(0.7, 1))) : s.q ? Math.max(40, len / 0.9) : Math.max(90, len / R(0.28, 0.45));
        strokes.push({ pts, t, d, ink: s.ink || figInk, part: s.part, eye: s.eye, lw: s.lw, a: s.a, hide: s.hide });
        if (!gen.char && !s.q && !s.hide) tracks.push({ pts, len, ink: s.ink || figInk, curvy: s.length >= 6 });
        t += d + (gen.char ? (s.q ? R(5, 15) : R(30, 90)) : s.q ? R(15, 45) : R(70, 220));
      }
      for (const l of fig.labels || []) { labels.push(glyph(l.t, l.x + fx, l.y + fy, size * 0.8, t)); t += R(120, 220); }
      if (fig.parts) { charParts = fig.parts.map(q => ({ ...q, px: q.px + fx, py: q.py + fy })); charCx = fx + fig.w / 2; charBy = fy + fig.h; charRock = fig.rock || 0; }
      if (!gen.char) figAnim = makeAnim(fig, fx, fy, figInk, tracks, size, false);
      w = Math.max(w, fx + fig.w + 12); h = Math.max(h, fy + fig.h + 14);
    }
    let meshInfo = null;
    if (gen.chess) { // the board draws itself, the pieces appear, then the game plays out move by move
      const sq = R(17, 21), x0 = sq * 0.75 + R(0, 8), y0 = T.h + R(6, 12);
      t += R(150, 300);
      for (const s of board(8, sq, x0, y0)) {
        const pts = wob(s, 0.45), d = s.q ? 140 : 900;
        strokes.push({ pts, t, d, ink, lw: s.q ? 1.2 : 1.7 }); t += d + (s.q ? R(10, 30) : 120);
      }
      const files = 'abcdefgh';
      for (let i = 0; i < 8; i++) { labels.push(glyph(files[i], x0 + i * sq + sq * 0.38, y0 + 8 * sq + sq * 0.5, sq * 0.55, t)); labels.push(glyph(String(8 - i), x0 - sq * 0.42, y0 + i * sq + sq * 0.62, sq * 0.55, t)); t += 40; }
      meshInfo = { chess: { game: gen.chess, frames: chessFrames(gen.chess), result: gen.chess.result, sq, x0: x0, y0, t0: t } };
      t += 900;
      w = Math.max(w, x0 + 8 * sq + 16, x0 + 10 * sq); h = Math.max(h, y0 + 8 * sq + sq * 2.1);
    }
    if (gen.model) { // a 3D character: size its box from how it looks at every turn of its walk
      const M = gen.model();
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const yaw of [0, 0.55, Math.PI / 2, Math.PI - 0.55, Math.PI]) for (const P of pose(M, 0, 0, yaw)) {
        const m = Math.max(...P.p.r) + (P.p.t === 'o' ? 16 : P.p.t === 'b' ? Math.hypot(...P.p.r) - Math.max(...P.p.r) : 0);
        x0 = Math.min(x0, P.c[0] - m); x1 = Math.max(x1, P.c[0] + m); y0 = Math.min(y0, P.c[1] - m); y1 = Math.max(y1, P.c[1] + m);
      }
      const fx = R(0, 16), fy = T.h + R(2, 8);
      t += R(150, 300);
      meshInfo = { model: M, mox: fx + 6 - x0 * M.s, moy: fy + 8 + y1 * M.s, m3t: t, yaw: 0.55 };
      t += M.parts.length * 110 + 400;
      w = Math.max(w, fx + (x1 - x0) * M.s + 12); h = Math.max(h, fy + (y1 - y0) * M.s + 16);
    }
    if (gen.mesh && !gen.model) {
      const S = gen.meshSize || R(100, 130), right = T.w < 200 && Math.random() < 0.5;
      const fx = right ? T.w + R(14, 30) : R(0, 24), fy = right ? R(-14, 4) : T.h + R(4, 12);
      const m = MESH[gen.mesh]();
      m.j = m.v.map(() => [R(-0.8, 0.8), R(-0.8, 0.8)]);
      t += R(200, 450);
      const ms = S * (gen.meshScale || 0.36);
      if (gen.limb) { // the globe's outline and a thin atmosphere ring
        for (const [rr, q] of [[ms, false], [ms + 6, true]]) { const pts = wob(circlePts(fx + S / 2, fy + S / 2, rr), 0.4); const d = q ? 500 : 900; strokes.push({ pts, t, d, ink }); t += d + R(80, 200); }
      }
      m.T = m.P.map(poly => { const d = m.segMs ? Math.min(1400, Math.max(120, (poly.length - 1) * m.segMs)) : Math.max(150, (poly.length - 1) * R(40, 65) + (poly.length === 2 ? 120 : 0)); const o = { t, d }; t += d + (m.segMs ? R(20, 60) : R(50, 170)); return o; });
      for (const l of gen.meshLabels || []) { labels.push(glyph(l.t, fx + l.x * S, fy + l.y * S, size * 0.8, t)); t += R(120, 220); }
      meshInfo = { mesh: m, mx: fx + S / 2, my: fy + S / 2, ms, tilt: gen.tilt ?? R(0.3, 0.6) * pick([1, -1]), ang: R(0, 6.28), spinV: R(0.25, 0.6) * pick([1, -1]), meshInk: Math.random() < 0.35 ? pick(INKS) : ink };
      w = Math.max(w, fx + S + 8); h = Math.max(h, fy + S + 8);
    }
    if (!gen.char && Math.random() < 0.3) { // underline or box the answer
      t += R(200, 400);
      const { lastX0: a, lastX1: b, lastY: y } = T;
      const pts = Math.random() < 0.5
        ? [[a - 4, y + 6], [b + 6, y + 5]]
        : [[a - 6, y - size * 0.95], [b + 6, y - size * 0.95], [b + 6, y + 8], [a - 6, y + 8], [a - 6, y - size * 0.95 + 3]];
      strokes.push({ pts: wob(pts, 0.5), t, d: 420, ink });
      t += 420;
    }

    // find a free spot
    const occ = occupied(), mine = occ.slice(occ.length - items.length);
    for (let k = 0; k < 80; k++) {
      const x = at ? at[0] : R(8, Math.max(9, W - w - 8)), y = at ? at[1] : R(8, Math.max(9, H - h - 8));
      const box = { x, y, w, h };
      // first look for open board; after that, sliding behind a card is fine
      if (at || !(k < 40 ? occ : mine).some(o => hit(o, box))) {
        return {
          x, y, w, h, g: gi, rot: gen.char ? 0 : R(-0.06, 0.06), born,
          vx: (gen.char ? R(22, 40) : R(8, 22)) * pick([-1, 1]), vy: gen.char ? R(-3, 3) : R(5, 16) * pick([-1, 1]), char: !!gen.char, parts: charParts, charCx, charBy, charRock, blinkP: R(2500, 5000), vr: gen.char ? 0 : R(-0.02, 0.02), ph: R(0, 6.28), ink, glyphs: T.glyphs, labels, strokes,
          wipe: Math.random() < 0.4, wild: Math.random() < WILD_CHANCE ? pickStunts() : null, stuntAt: t + R(1200, 4000), stuntDur: R(3500, 6000), drawn: t, hold: gen.chess ? (gen.chess.uci.split(' ').length - 1) * MOVE_MS + SLIDE_MS + 6000 : gen.quote ? R(14000, 22000) : R(9000, 18000), fade: R(1200, 2200), anim: figAnim, ...meshInfo,
        };
      }
    }
    return null;
  }

  function strokeTo(pts, p) {
    const n = pts.length - 1, upto = p * n, k = Math.floor(upto);
    if (k < 0 || n < 1) return;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i <= Math.min(k, n); i++) ctx.lineTo(pts[i][0], pts[i][1]);
    if (k < n) { const f = upto - k, [x1, y1] = pts[k], [x2, y2] = pts[k + 1]; ctx.lineTo(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f); }
    ctx.stroke();
  }

  /* ---------- motion: once a figure is drawn it comes alive ---------- */
  // tracks: the figure's curves (a glowing point runs along them); fn: the figure's own motion, in its own coordinates
  function makeAnim(fig, fx, fy, ink, tracks, size, big) {
    tracks.sort((a, b) => b.len - a.len);
    const long = tracks.filter(tr => tr.len > 40), curvy = long.filter(tr => tr.curvy), keep = fig.anim ? [] : (curvy.length ? curvy : long).slice(0, big ? 3 : 2);
    for (const tr of keep) { tr.cum = [0]; for (let i = 1; i < tr.pts.length; i++) tr.cum.push(tr.cum[i - 1] + Math.hypot(tr.pts[i][0] - tr.pts[i - 1][0], tr.pts[i][1] - tr.pts[i - 1][1])); tr.len = tr.cum.at(-1); tr.ph = R(0, 1); }
    if (!fig.anim && !keep.length) return null;
    return { fn: fig.anim || null, fx, fy, ink, tracks: keep, size, big, ph: R(0, 20) };
  }
  const at = (tr, d) => { // point at distance d along a track
    d = Math.max(0, Math.min(tr.len, d)); let lo = 0, hi = tr.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (tr.cum[m] < d) lo = m; else hi = m; }
    const f = (d - tr.cum[lo]) / ((tr.cum[hi] - tr.cum[lo]) || 1), a = tr.pts[lo], b = tr.pts[hi];
    return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  };
  function drawAnim(it, k, life) {
    const an = it.anim, base = BASE_ALPHA * life * Math.min(1, k / 0.6), lw0 = an.big ? 2.4 : 1.7;
    ctx.save(); ctx.lineCap = 'round';
    for (const tr of an.tracks) { // a bright head with a fading tail, looping along the curve
      const sp = an.big ? 120 : 70, head = ((k * sp / tr.len + tr.ph) % 1) * tr.len, tail = Math.min(tr.len * 0.25, an.big ? 150 : 70), n = 14;
      ctx.strokeStyle = ctx.fillStyle = it.rainbowInk || tr.ink;
      for (let i = 0; i < n; i++) {
        const d0 = head - tail * (1 - i / n), d1 = head - tail * (1 - (i + 1) / n); if (d1 < 0) continue;
        const a = at(tr, d0), b = at(tr, d1); ctx.globalAlpha = Math.min(1, base * 1.9 * ((i + 1) / n) ** 1.6); ctx.lineWidth = lw0 + 1.4 * (i / n);
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
      const p = at(tr, head); ctx.globalAlpha = Math.min(1, base * 2.4); ctx.beginPath(); ctx.arc(p[0], p[1], an.big ? 3.6 : 2.6, 0, TAU); ctx.fill();
      ctx.globalAlpha = base * 0.7; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p[0], p[1], (an.big ? 7 : 5) + Math.sin(k * 6) * 1.2, 0, TAU); ctx.stroke();
    }
    if (an.fn) {
      ctx.translate(an.fx, an.fy);
      const col = c => it.rainbowInk || c || an.ink;
      const A = {
        line(x1, y1, x2, y2, a = 1, c) { ctx.strokeStyle = col(c); ctx.globalAlpha = Math.min(1, base * 1.8 * a); ctx.lineWidth = lw0 + 0.3; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); },
        dashed(x1, y1, x2, y2, a = 1, c) { ctx.setLineDash([3, 4]); A.line(x1, y1, x2, y2, a, c); ctx.setLineDash([]); },
        fill(x, y, r, a = 1, c) { ctx.fillStyle = col(c); ctx.globalAlpha = Math.min(1, base * 2.4 * a); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); },
        ring(x, y, r, a = 1, c) { if (r <= 0) return; ctx.strokeStyle = col(c); ctx.globalAlpha = Math.min(1, base * 1.8 * a); ctx.lineWidth = lw0; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); },
        arc(x, y, r, a0, a1, a = 1, c) { const n = 12; ctx.strokeStyle = col(c); ctx.lineWidth = lw0 + 0.6; for (let i = 0; i < n; i++) { ctx.globalAlpha = Math.min(1, base * 1.8 * a * (i + 1) / n); ctx.beginPath(); ctx.arc(x, y, r, a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n); ctx.stroke(); } },
        path(pts, a = 1, c, dash) { if (pts.length < 2) return; if (dash) ctx.setLineDash([5, 5]); ctx.strokeStyle = col(c); ctx.globalAlpha = Math.min(1, base * 1.8 * a); ctx.lineWidth = lw0 + 0.2; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke(); ctx.setLineDash([]); },
        cover(pts) { ctx.fillStyle = BG; ctx.globalAlpha = Math.min(1, life * Math.min(1, k / 0.6)); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (const q of pts) ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill(); },
        ellipse(x, y, rx, ry, a = 1, c) { ctx.strokeStyle = col(c); ctx.globalAlpha = Math.min(1, base * 1.8 * a); ctx.lineWidth = lw0; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, -0.35, 0, TAU); ctx.stroke(); },
        text(t, x, y, a = 1, c) { ctx.fillStyle = col(c); ctx.globalAlpha = Math.min(1, base * 1.8 * a); ctx.font = `${(an.size * 0.62).toFixed(1)}px ${FONT}`; ctx.fillText(t, x, y); },
      };
      an.fn(A, k + an.ph);
    }
    ctx.restore();
  }

  function drawItem(it, now) {
    if (it.gone) return false;
    const e = now - it.born;
    if (e < 0) return true;
    const out = e - it.drawn - it.hold;
    const fade = it.wipe ? it.fade * 1.6 : it.fade, prog = out > 0 ? out / fade : 0;
    if (prog >= 1) return false;
    const life = (it.wipe ? 1 : 1 - prog) * (it.am || 1);
    ctx.save();
    const sc = it.sc ?? 1, sh = it.shakeAmt || 0;
    ctx.translate(it.x + it.w / 2 + (sh ? R(-sh, sh) : 0), it.y + it.h / 2 + (sh ? R(-sh, sh) : 0)); ctx.rotate(it.rot);
    ctx.scale(sc * (it.flipX ?? 1), sc); ctx.translate(-it.w / 2, -it.h / 2);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 1.7;
    const wx = -14 + prog * (it.w + 34); // eraser position while wiping, left to right
    if (it.wipe && out > 0) { ctx.save(); ctx.beginPath(); ctx.rect(wx + 9, -30, it.w + 60, it.h + 60); ctx.clip(); }
    for (const g of it.glyphs.concat(it.labels)) {
      if (g.t > e) continue;
      ctx.globalAlpha = BASE_ALPHA * life * Math.min(1, (e - g.t) / 90);
      ctx.fillStyle = it.rainbowInk || it.ink;
      ctx.font = `${g.s.toFixed(1)}px ${FONT}`;
      ctx.save(); ctx.translate(g.x, g.y); ctx.rotate(g.r); ctx.fillText(g.ch, 0, 0); ctx.restore();
    }
    const blink = it.char && now % it.blinkP < 140, walk = it.walk || 0, gait = it.sp ?? 1;
    for (const s of it.strokes) {
      if (s.t > e) continue;
      if (s.eye && blink) continue;
      ctx.globalAlpha = BASE_ALPHA * life * (s.a ?? 1) * (s.hide && it.anim && e > it.drawn ? Math.max(0, 1 - (e - it.drawn) / 700) : 1);
      if (ctx.globalAlpha <= 0) continue;
      ctx.lineWidth = s.lw || 1.7;
      ctx.strokeStyle = it.rainbowInk || s.ink;
      if (it.char && it.parts) { // face the way it's walking, bob a little, swing arms, legs and tails
        ctx.save();
        if (it.vx < 0) { ctx.translate(it.charCx, 0); ctx.scale(-1, 1); ctx.translate(-it.charCx, 0); }
        ctx.translate(0, -Math.abs(Math.sin(walk)) * 2.5 * gait);
        if (it.charRock) { ctx.translate(it.charCx, it.charBy); ctx.rotate(Math.sin(walk) * it.charRock * gait); ctx.translate(-it.charCx, -it.charBy); }
        if (s.part != null && it.parts) { const q = it.parts[s.part]; ctx.translate(q.px, q.py); ctx.rotate(Math.sin(walk + q.phase) * q.amp * gait); ctx.translate(-q.px, -q.py); }
        strokeTo(s.pts, Math.min(1, (e - s.t) / s.d));
        ctx.restore();
      } else strokeTo(s.pts, Math.min(1, (e - s.t) / s.d));
    }
    ctx.lineWidth = 1.7;
    if (it.mesh) drawMesh(it, e, life);
    if (it.model) draw3d(it, e, life, now);
    if (it.chess) drawChess(it, e, life);
    if (it.anim && e > it.drawn && !REDUCED) drawAnim(it, (e - it.drawn) / 1000, life);
    if (it.wipe && out > 0) {
      ctx.restore();
      // the eraser: a felt block scrubbing up and down as it sweeps across
      const ey = it.h / 2 + (it.h / 2) * Math.sin(prog * Math.PI * 7), tilt = Math.sin(prog * 40) * 0.12;
      ctx.save(); ctx.translate(wx, ey); ctx.rotate(tilt);
      ctx.globalAlpha = Math.min(1, BASE_ALPHA * 1.6) * Math.min(1, (1 - prog) * 6);
      ctx.strokeStyle = '#ece8dc'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.rect(-9, -20, 18, 40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-9, -8); ctx.lineTo(9, -8); ctx.stroke();
      for (let y = -4; y < 20; y += 4) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(8, y + 3); ctx.stroke(); }
      ctx.restore();
    }
    ctx.restore();
    return true;
  }

  let nextSpawn = 0, last = 0;
  /* ---------- stunts: 5% of items pull a random pair of wild moves ---------- */
  const STUNTS = ['spin', 'bulldoze', 'rocket', 'grow', 'shake', 'rainbow', 'flip', 'ricochet', 'shrink', 'orbit'];
  const CLASH = [['rocket', 'ricochet'], ['rocket', 'orbit'], ['rocket', 'shrink'], ['shrink', 'grow'], ['ricochet', 'orbit'], ['shrink', 'orbit']];
  const WILD_CHANCE = /[?&]wild/.test(location.search) ? 1 : 0.001;
  function pickStunts() {
    for (;;) {
      const a = pick(STUNTS), b = pick(STUNTS);
      if (a !== b && !CLASH.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) return [a, b];
    }
  }
  const TAU = Math.PI * 2;
  function stunt(it, dt, now) { // returns true when the stunt is steering the item itself
    const e = now - it.born;
    if (!it.wild || it.stuntDone || e < it.stuntAt) return false;
    const S = it.wild, has = k => S.includes(k), st = (e - it.stuntAt) / it.stuntDur;
    if (!it.stunting) {
      it.stunting = true; const a = R(0, TAU); it.dir = [Math.cos(a), Math.sin(a)];
      it.orbA = Math.atan2(it.y + it.h / 2 - H / 2, it.x + it.w / 2 - W / 2);
      it.hold += it.stuntDur + 2500; // don't fade out mid-stunt
    }
    it.heavy = has('bulldoze');
    if (has('spin')) { it.rot += dt * 14; if (it.mesh) it.ang += dt * 12; }
    it.sc = has('shrink') ? Math.max(0.001, 1 - st) : has('grow') ? 1 + 1.3 * Math.sin(Math.PI * Math.min(1, st)) : 1;
    if (has('shrink')) it.rot += dt * 9;
    it.flipX = has('flip') ? Math.cos(st * Math.PI * 8) : 1;
    it.shakeAmt = has('shake') ? 6 : 0;
    it.rainbowInk = has('rainbow') ? `hsl(${(now / 4) % 360} 85% 70%)` : null;
    const offscreen = it.x > W + 60 || it.x + it.w < -60 || it.y > H + 60 || it.y + it.h < -60;
    if (has('rocket')) { // blast off and never come back
      const sp = 40 + 1900 * st * st;
      it.x += it.dir[0] * sp * dt; it.y += it.dir[1] * sp * dt;
      if (offscreen) it.gone = true;
      return true;
    }
    if (st >= 1) {
      if (has('shrink')) { it.gone = true; return true; }
      it.stuntDone = true; it.stunting = false; it.heavy = false; it.sc = 1; it.flipX = 1; it.shakeAmt = 0; it.rainbowInk = null; it.settle = true;
      return false;
    }
    if (has('orbit')) { // whip around the middle of the page
      it.orbA += dt * 3.2; const r = Math.min(W, H) * 0.33, q = Math.min(1, dt * 4);
      it.x += (W / 2 + r * Math.cos(it.orbA) - it.w / 2 - it.x) * q; it.y += (H / 2 + r * Math.sin(it.orbA) - it.h / 2 - it.y) * q;
      return true;
    }
    if (has('ricochet')) { // pinball off the walls
      it.x += it.dir[0] * 520 * dt; it.y += it.dir[1] * 520 * dt;
      if (it.x < 0 || it.x + it.w > W) { it.dir[0] = -it.dir[0]; it.x = Math.max(0, Math.min(W - it.w, it.x)); }
      if (it.y < 0 || it.y + it.h > H) { it.dir[1] = -it.dir[1]; it.y = Math.max(0, Math.min(H - it.h, it.y)); }
      return true;
    }
    return false;
  }

  function move(it, dt, now) {
    if (stunt(it, dt, now)) return;
    if (it.settle) { const target = Math.round(it.rot / TAU) * TAU; it.rot += (target - it.rot) * Math.min(1, dt * 3); if (Math.abs(target - it.rot) < 0.02) { it.rot -= target; it.settle = false; } }
    // drift for a while, then stop and rest for a while, easing in and out
    if (it.until === undefined) { it.moving = Math.random() < 0.6; it.until = now + R(1500, 8000); it.sp = it.moving ? 1 : 0; }
    if (now > it.until) { it.moving = !it.moving; it.until = now + (it.moving ? R(3000, 11000) : R(1500, 7000)); }
    it.sp += ((it.moving ? 1 : 0) - it.sp) * Math.min(1, dt * 1.8);
    const k = it.sp;
    it.x += it.vx * dt * k; it.y += it.vy * dt * k; it.rot += it.vr * dt * k;
    if (it.mesh) it.ang += it.spinV * dt * (0.25 + 0.75 * k);
    if (it.char) it.walk = (it.walk || 0) + dt * 8 * k;
    if (it.model) { // turn to face where it's walking, and toward you when it stops
      const tgt = k > 0.35 ? (it.vx > 0 ? 0.55 : Math.PI - 0.55) : Math.PI / 2;
      it.yaw += (tgt - it.yaw) * Math.min(1, dt * 2.2);
    }
    if (!it.settle && !it.stunting && (it.rot > 0.12 || it.rot < -0.12)) it.vr = -it.vr;
    if (it.x < 0) { it.x = 0; it.vx = Math.abs(it.vx); }
    if (it.x + it.w > W) { it.x = W - it.w; it.vx = -Math.abs(it.vx); }
    if (it.y < 0) { it.y = 0; it.vy = Math.abs(it.vy); }
    if (it.y + it.h > H) { it.y = H - it.h; it.vy = -Math.abs(it.vy); }
  }
  /* Items bump into each other: whoever touches bounces apart, and a resting one gets knocked into motion. */
  function bump(now) {
    const live = items.filter(it => !it.big && now >= it.born && !(it.wipe && now - it.born > it.drawn + it.hold));
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox <= 0 || oy <= 0) continue;
      if ((a.stunting && !a.heavy) || (b.stunting && !b.heavy)) continue; // mid-stunt ghosts pass through
      if (a.heavy !== b.heavy) { // a bulldozer shoves the other one out of its way, hard
        const hv = a.heavy ? a : b, o = a.heavy ? b : a;
        const dx = o.x + o.w / 2 - (hv.x + hv.w / 2), dy = o.y + o.h / 2 - (hv.y + hv.h / 2);
        if (ox < oy) { o.x += Math.sign(dx || 1) * (ox + 1); o.vx = Math.sign(dx || 1) * Math.max(Math.abs(o.vx), 22); }
        else { o.y += Math.sign(dy || 1) * (oy + 1); o.vy = Math.sign(dy || 1) * Math.max(Math.abs(o.vy), 16); }
        o.moving = true; o.until = now + R(2500, 6000); o.sp = 7;
        continue;
      }
      if (ox < oy) {
        const aLeft = a.x + a.w / 2 < b.x + b.w / 2, push = ox / 2 + 0.5;
        a.x += aLeft ? -push : push; b.x += aLeft ? push : -push;
        a.vx = (aLeft ? -1 : 1) * Math.abs(a.vx); b.vx = (aLeft ? 1 : -1) * Math.abs(b.vx);
      } else {
        const aTop = a.y + a.h / 2 < b.y + b.h / 2, push = oy / 2 + 0.5;
        a.y += aTop ? -push : push; b.y += aTop ? push : -push;
        a.vy = (aTop ? -1 : 1) * Math.abs(a.vy); b.vy = (aTop ? 1 : -1) * Math.abs(b.vy);
      }
      for (const it of [a, b]) {
        if (!it.moving) { it.moving = true; it.until = now + R(2500, 7000); }
        it.sp = Math.max(it.sp || 0, 0.6); // a little kick, then it eases back to cruising speed
        if (it.mesh) it.spinV = -it.spinV; // spinning shapes flip their spin on impact
      }
    }
  }


  /* ---------- the big wipe: now and then a giant eraser clears the whole board,
     nothing new starts, and one very big equation with its picture gets the board to itself ---------- */
  const BIG_INKS = { a: '#8fb4e8', b: '#9fd6a8', c: '#e89a8f', d: '#d9b96a' };
  const colored = (s, ink) => { s.ink = ink; return s; };
  const ell = (cx, cy, rx, ry, a0 = 0, sw = Math.PI * 2, n = 28) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + sw * i / n; p.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); } return p; };
  const BIGS = [
    S => { // Fourier series building a square wave
      const fw = S * 1.7, fh = S * 0.8, X = 2 * Math.PI, mx = x => (x + X) / (2 * X) * fw, my = y => fh / 2 - y / 3 * fh;
      const st = [...arrow(0, fh / 2, fw, fh / 2), ...arrow(fw / 2, fh, fw / 2, 0)];
      for (const k of [-2, -1, 1, 2]) st.push(quick([[mx(k * Math.PI), fh / 2 - 4], [mx(k * Math.PI), fh / 2 + 4]]));
      const sq = []; for (let k = -2; k < 2; k++) { const y = k % 2 === 0 ? 1 : -1; sq.push([[mx(k * Math.PI), my(y)], [mx((k + 1) * Math.PI), my(y)]]); }
      for (const s of sq) st.push(...dashed(s[0][0], s[0][1], s[1][0], s[1][1], 6));
      for (let k = -1; k <= 1; k++) st.push(...dashed(mx(k * Math.PI), my(1), mx(k * Math.PI), my(-1), 6));
      const part = (n, ink) => { const p = []; for (let i = 0; i <= 260; i++) { const x = -X + 2 * X * i / 260; let y = 0; for (let k = 1; k <= n; k++) y += Math.sin((2 * k - 1) * x) / (2 * k - 1); p.push([mx(x), my(4 / Math.PI * y)]); } return colored(p, ink); };
      st.push(part(1, BIG_INKS.a), part(3, BIG_INKS.b), part(12, BIG_INKS.c));
      return { lines: ['Fourier series of a square wave', 'f(x) = (4/π) Σ sin((2k−1)x) / (2k−1)', '     = (4/π)[ sin x + sin 3x/3 + sin 5x/5 + … ]', 'each term adds a faster wiggle', 'more terms → sharper corners (Gibbs: ~9% overshoot)'],
        fig: { w: fw, h: fh, strokes: st, labels: [{ t: '1 term', x: mx(-X * 0.95), y: my(1.45) }, { t: '3 terms', x: mx(-X * 0.62), y: my(1.45) }, { t: '12 terms', x: mx(-X * 0.25), y: my(1.45) }, { t: 'π', x: mx(Math.PI) - 4, y: fh / 2 + 22 }, { t: '−π', x: mx(-Math.PI) - 8, y: fh / 2 + 22 }, { t: 'x', x: fw - 8, y: fh / 2 + 22 }] } };
    },
    S => { // Euler's formula: the unit circle, and the Taylor series walking to −1
      const r = S * 0.36, cx = r + 30, cy = r + 30, st = [], lb = [];
      st.push(...arrow(cx - r - 26, cy, cx + r + 30, cy), ...arrow(cx, cy + r + 26, cx, cy - r - 30), ell(cx, cy, r, r, R(0, 6), TAU + 0.12, 120));
      const th = 0.9, px = cx + r * Math.cos(th), py = cy - r * Math.sin(th);
      st.push(colored([[cx, cy], [px, py]], BIG_INKS.d), ...dashed(px, py, px, cy, 5).map(s => colored(s, BIG_INKS.a)), ...dashed(px, py, cx, py, 5).map(s => colored(s, BIG_INKS.b)), dot(px, py));
      st.push(colored(circlePts(cx, cy, r * 0.22, -th, th), BIG_INKS.d), dot(cx - r, cy));
      lb.push({ t: 'Re', x: cx + r + 18, y: cy + 20 }, { t: 'Im', x: cx + 8, y: cy - r - 22 }, { t: '1', x: cx + r + 4, y: cy + 18 }, { t: 'i', x: cx + 6, y: cy - r - 4 }, { t: '−1 = e^(iπ)', x: cx - r - 18, y: cy + 22 }, { t: 'θ', x: cx + r * 0.27, y: cy - 6 }, { t: 'e^(iθ)', x: px + 6, y: py - 8 }, { t: 'cos θ', x: (cx + px) / 2 - 14, y: cy + 20 }, { t: 'i sin θ', x: cx - 52, y: (cy + py) / 2 + 4 });
      // second panel: partial sums of e^(iπ) = Σ (iπ)^n / n! spiral in on −1
      const u = S * 0.085, ox = cx * 2 + 60 + 4.3 * u, oy = cy, pts = [];
      let re = 0, im = 0, tr = 1, ti = 0;
      for (let n = 0; n <= 14; n++) { re += tr; im += ti; pts.push([ox + re * u, oy - im * u]); const nr = -ti * Math.PI / (n + 1), ni = tr * Math.PI / (n + 1); tr = nr; ti = ni; }
      st.push(...arrow(ox - 4.6 * u, oy, ox + 2 * u, oy), ...arrow(ox, oy + 3 * u, ox, oy - 3.6 * u));
      st.push(colored(pts, BIG_INKS.c), ...pts.slice(0, 8).map(([x, y]) => colored(dot(x, y), BIG_INKS.c)), circlePts(ox - u, oy, 5));
      lb.push({ t: '1', x: pts[0][0] + 4, y: pts[0][1] + 18 }, { t: '1 + iπ', x: pts[1][0] + 6, y: pts[1][1] }, { t: '− π²/2!', x: pts[2][0] - 10, y: pts[2][1] - 10 }, { t: '→ −1', x: ox - u - 18, y: oy + 26 });
      return { lines: ["Euler's formula", 'e^(iθ) = cos θ + i sin θ', 'from  e^x = 1 + x + x²/2! + x³/3! + …', 'put θ = π :   e^(iπ) = −1', 'e^(iπ) + 1 = 0'],
        fig: { w: ox + 2.4 * u, h: cy + r + 40, strokes: st, labels: lb } };
    },
    S => { // the bell curve, with coin-flip bars underneath
      const fw = S * 1.5, fh = S * 0.75, base = fh - 20, X = 3.6, mx = x => (x + X) / (2 * X) * fw, pk = fh * 0.78;
      const phi = x => Math.exp(-x * x / 2), st = [...arrow(0, base, fw, base)];
      const n = 12, sd = Math.sqrt(n) / 2; // bars: number of heads in 12 coin flips, scaled onto the curve
      const C = k => { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); return c; }, top = C(6);
      for (let k = 0; k <= n; k++) { const z = (k - 6) / sd, bw = 1 / sd, h = C(k) / top * pk; if (h < 2) continue; st.push(colored(quick(rect(mx(z - bw / 2), base - h, mx(z + bw / 2) - mx(z - bw / 2), h)), BIG_INKS.a)); }
      const curve = []; for (let i = 0; i <= 200; i++) { const x = -X + 2 * X * i / 200; curve.push([mx(x), base - phi(x) * pk]); }
      st.push(curve);
      for (let x = -0.98; x <= 0.98; x += 0.085) st.push(colored(quick([[mx(x), base], [mx(x), base - phi(x) * pk]]), BIG_INKS.d));
      for (const s of [-3, -2, -1, 1, 2, 3]) st.push(...dashed(mx(s), base, mx(s), base - phi(s) * pk - 14, 5));
      const lb = [-3, -2, -1, 0, 1, 2, 3].map(s => ({ t: s ? `${s < 0 ? '−' : ''}${Math.abs(s)}σ` : 'μ', x: mx(s) - 10, y: base + 22 }));
      lb.push({ t: '68%', x: mx(0) - 16, y: base - pk * 0.35 }, { t: '95%', x: mx(1.5) - 6, y: base - phi(1.5) * pk - 22 }, { t: '99.7%', x: mx(2.5) - 4, y: base - phi(2.5) * pk - 24 }, { t: 'heads in 12 coin flips', x: mx(-3.4), y: base - pk * 0.92 });
      return { lines: ['The bell curve', 'φ(x) = e^(−x²/2) / √(2π)', '∫ e^(−x²) dx = √π   (over all x)', '68% within 1σ · 95% within 2σ · 99.7% within 3σ', 'add up many random things → this shape (central limit theorem)'],
        fig: { w: fw, h: fh, strokes: st, labels: lb } };
    },
    S => { // Pythagoras: the squares on the legs fill the square on the hypotenuse
      const u = S / 11.5, ox = 3 * u + 14, oy = 7 * u + 14, st = [], lb = [];
      const A = [ox, oy], B = [ox + 4 * u, oy], C = [ox, oy - 3 * u], n = [3 * u, -4 * u];
      st.push([A, B, C, A], quick([[ox + 9, oy], [ox + 9, oy - 9], [ox, oy - 9]]));
      const sq = (P, Q, d, ink, k) => { // square on PQ pushed out along d, with its unit grid
        const P2 = [P[0] + d[0], P[1] + d[1]], Q2 = [Q[0] + d[0], Q[1] + d[1]];
        st.push(colored([P, Q, Q2, P2, P], ink));
        for (let i = 1; i < k; i++) { const f = i / k;
          st.push(colored(quick([[P[0] + (Q[0] - P[0]) * f, P[1] + (Q[1] - P[1]) * f], [P2[0] + (Q2[0] - P2[0]) * f, P2[1] + (Q2[1] - P2[1]) * f]]), ink));
          st.push(colored(quick([[P[0] + d[0] * f, P[1] + d[1] * f], [Q[0] + d[0] * f, Q[1] + d[1] * f]]), ink)); }
        return [(P[0] + Q2[0]) / 2, (P[1] + Q2[1]) / 2];
      };
      const cb = sq(A, B, [0, 4 * u], BIG_INKS.a, 4), ca = sq(A, C, [-3 * u, 0], BIG_INKS.b, 3), cc = sq(B, C, n, BIG_INKS.c, 5);
      lb.push({ t: 'b', x: ox + 2 * u - 4, y: oy - 8 }, { t: 'a', x: ox + 8, y: oy - 1.5 * u + 6 }, { t: 'c', x: ox + 2 * u + 4, y: oy - 1.5 * u - 6 });
      lb.push({ t: 'b² = 16', x: cb[0] - 30, y: cb[1] + 8 }, { t: 'a² = 9', x: ca[0] - 26, y: ca[1] + 6 }, { t: 'c² = 25', x: cc[0] - 26, y: cc[1] + 6 });
      return { lines: ['Pythagorean theorem', 'a² + b² = c²', '3² + 4² = 5²   →   9 + 16 = 25', 'the two small squares exactly fill the big one', 'distance: d = √((x₂ − x₁)² + (y₂ − y₁)²)'],
        fig: { w: 10 * u + 28, h: 11 * u + 28, strokes: st, labels: lb } };
    },
    S => { // the derivative: secant lines closing in on the tangent
      const fw = S * 1.4, fh = S * 0.95, X0 = -0.6, X1 = 3.6, Y0 = -0.6, Y1 = 6.3;
      const mx = x => (x - X0) / (X1 - X0) * fw, my = y => fh - (y - Y0) / (Y1 - Y0) * fh, f = x => x * x / 2;
      const st = [...arrow(0, my(0), fw, my(0)), ...arrow(mx(0), fh, mx(0), 0)], lb = [];
      const curve = []; for (let i = 0; i <= 120; i++) { const x = -0.5 + 3.95 * i / 120; if (f(x) <= Y1) curve.push([mx(x), my(f(x))]); }
      st.push(curve);
      const x0 = 1, line = (m, a, b, ink) => colored([[mx(a), my(f(x0) + m * (a - x0))], [mx(b), my(f(x0) + m * (b - x0))]], ink);
      [[2, BIG_INKS.a], [1, BIG_INKS.b], [0.5, BIG_INKS.c]].forEach(([h, ink]) => {
        const m = (f(x0 + h) - f(x0)) / h; st.push(line(m, x0 - 0.55, Math.min(x0 + h + 0.35, x0 + (Y1 - 0.3 - f(x0)) / m), ink), colored(dot(mx(x0 + h), my(f(x0 + h))), ink));
        lb.push({ t: `h = ${h === 0.5 ? '½' : h}`, x: mx(x0 + h) + 8, y: my(f(x0 + h)) + 4 });
      });
      st.push(...dashed(mx(x0 - 0.9), my(f(x0) - 0.9), mx(x0 + 1.7), my(f(x0) + 1.7), 6).map(s => colored(s, BIG_INKS.d)), dot(mx(x0), my(f(x0))));
      lb.push({ t: 'P', x: mx(x0) - 18, y: my(f(x0)) + 4 }, { t: 'tangent, slope 1', x: mx(x0 + 1.75), y: my(f(x0) + 1.7) + 6 }, { t: 'y = x²/2', x: mx(2.2) - 80, y: my(f(2.2)) - 6 }, { t: 'x', x: fw - 8, y: my(0) + 22 });
      return { lines: ['The derivative', 'f′(x) = lim (h→0)  [ f(x + h) − f(x) ] / h', 'shrink h: the secant slopes approach the tangent slope', 'f(x) = x²/2   ⇒   f′(x) = x', 'at x = 1 the slope is exactly 1'],
        fig: { w: fw, h: fh, strokes: st, labels: lb } };
    },
    S => { // area under x² by thinner and thinner rectangles
      const fw = S * 1.2, fh = S * 0.95, mx = x => 20 + x * (fw - 40), my = y => fh - 20 - y * (fh - 40), st = [], lb = [];
      st.push(...arrow(0, my(0), fw, my(0)), ...arrow(mx(0), fh, mx(0), 0));
      const n = 10;
      for (let k = 1; k <= n; k++) { const x = (k - 1) / n, h = (k / n) ** 2; st.push(colored(quick(rect(mx(x), my(h), mx(1 / n) - mx(0), my(0) - my(h))), BIG_INKS.a)); }
      for (let x = 0.02; x < 1; x += 0.03) st.push(colored(quick([[mx(x), my(0)], [mx(x), my(x * x)]]), BIG_INKS.d));
      const curve = []; for (let i = 0; i <= 100; i++) { const x = i / 100 * 1.08; curve.push([mx(x), my(x * x)]); }
      st.push(curve, quick([[mx(1), my(0) - 4], [mx(1), my(0) + 4]]));
      lb.push({ t: '0', x: mx(0) - 6, y: my(0) + 22 }, { t: '1', x: mx(1) - 4, y: my(0) + 22 }, { t: 'y = x²', x: mx(0.62), y: my(0.62) - 30 }, { t: 'area = ⅓', x: mx(0.62) + 4, y: my(0.12) }, { t: '10 rectangles', x: mx(0.05), y: my(0.75) });
      return { lines: ['Area under a curve', '∫₀¹ x² dx  =  lim (n→∞) Σ (k/n)² · (1/n)', '=  lim (n+1)(2n+1) / (6n²)', '=  1/3', 'thinner rectangles → the exact area'],
        fig: { w: fw, h: fh, strokes: st, labels: lb } };
    },
    S => { // the golden ratio hiding in the Fibonacci squares
      const u = S * 1.05 / 21, X = x => 14 + (x + 3) * u, Y = y => 14 + (y + 5) * u, st = [], lb = [];
      const sqs = [[0, 0, 1], [1, 0, 1], [0, 1, 2], [-3, 0, 3], [-3, -5, 5], [2, -5, 8], [-3, 3, 13]];
      const arcs = [[1, 1, 1, 180], [1, 1, 1, 270], [0, 1, 2, 0], [0, 0, 3, 90], [2, 0, 5, 180], [2, 3, 8, 270], [-3, 3, 13, 0]];
      sqs.forEach(([x, y, s]) => { st.push(quick(rect(X(x), Y(y), s * u, s * u))); lb.push({ t: String(s), x: X(x + s / 2) - 4, y: Y(y + s / 2) + 6 }); });
      const sp = []; arcs.forEach(([cx, cy, r, a0]) => { for (let i = 0; i <= 24; i++) { const a = (a0 + 90 * i / 24) * Math.PI / 180; sp.push([X(cx + r * Math.cos(a)), Y(cy + r * Math.sin(a))]); } });
      st.push(colored(sp, BIG_INKS.d));
      return { lines: ['The golden ratio', 'φ = (1 + √5) / 2 ≈ 1.618034', 'Fibonacci: 1, 1, 2, 3, 5, 8, 13, 21, …', 'F(n+1) / F(n) → φ      13/8 = 1.625 · 21/13 ≈ 1.615', 'φ² = φ + 1'],
        fig: { w: 13 * u + 28, h: 21 * u + 28, strokes: st, labels: lb } };
    },
    S => { // projectiles at different angles, same speed
      const fw = S * 1.5, fh = S * 0.72, base = fh - 16, mx = x => 14 + x * (fw - 40), my = y => base - y / 0.5 * (fh - 40), st = [], lb = [];
      st.push(...arrow(0, base, fw, base), ...arrow(14, fh, 14, 0));
      const inks = [BIG_INKS.a, BIG_INKS.b, BIG_INKS.d, BIG_INKS.c, '#ece8dc'];
      [15, 30, 45, 60, 75].forEach((deg, i) => {
        const th = deg * Math.PI / 180, R2 = Math.sin(2 * th), p = [];
        for (let k = 0; k <= 80; k++) { const x = R2 * k / 80; p.push([mx(x), my(x * Math.tan(th) - x * x / (2 * Math.cos(th) ** 2))]); }
        const s = colored(p, inks[i]); if (deg === 45) s.lw = 2.8; st.push(s);
        lb.push({ t: `${deg}°`, x: mx(R2 / 2) - 10, y: my(Math.sin(th) ** 2 / 2) - 10 });
      });
      st.push(...arrow(mx(0), my(0), mx(0.13), my(0.13)).map(s => colored(s, BIG_INKS.d)));
      lb.push({ t: 'v', x: mx(0.13) + 4, y: my(0.13) }, { t: 'max range at 45°', x: mx(0.7), y: base + 24 }, { t: '15° and 75° land together', x: mx(0.22), y: base + 24 });
      return { lines: ['Projectile motion', 'y = x · tan θ − g x² / (2 v² cos² θ)', 'range  R = v² sin 2θ / g', 'the longest throw is at θ = 45°', '(ignoring air drag)'],
        fig: { w: fw, h: fh + 30, strokes: st, labels: lb } };
    },
    S => { // a particle in a box: standing waves and stepped energies
      const L = S * 1.2, k = S * 0.92 / 19, base = 19.5 * k, x0 = 62, st = [], lb = [];
      st.push([[x0, 4], [x0, base]], [[x0, base], [x0 + L, base]], [[x0 + L, base], [x0 + L, 4]]);
      for (let y = 10; y < base; y += 9) st.push(quick([[x0 - 8, y + 6], [x0, y]]), quick([[x0 + L, y + 6], [x0 + L + 8, y]]));
      const inks = [BIG_INKS.a, BIG_INKS.b, BIG_INKS.d, BIG_INKS.c];
      for (let n = 1; n <= 4; n++) {
        const yl = base - (n * n + 1.5) * k, a = k * 1.25, p = [];
        st.push(...dashed(x0, yl, x0 + L, yl, 5));
        for (let i = 0; i <= 90; i++) p.push([x0 + L * i / 90, yl - a * Math.sin(n * Math.PI * i / 90)]);
        st.push(colored(p, inks[n - 1]));
        lb.push({ t: `n = ${n}`, x: x0 + L + 16, y: yl + 5 }, { t: n === 1 ? 'E₁' : `${n * n}E₁`, x: x0 - 56, y: yl + 5 });
      }
      lb.push({ t: '0', x: x0 - 4, y: base + 20 }, { t: 'L', x: x0 + L - 4, y: base + 20 });
      return { lines: ['Particle in a box', 'ψₙ(x) = √(2/L) · sin(nπx / L)', 'Eₙ = n² h² / (8 m L²)', 'only whole half-waves fit → energy comes in steps', 'the lowest energy is never zero'],
        fig: { w: x0 + L + 70, h: base + 30, strokes: st, labels: lb } };
    },
    S => { // Gauss's sum: two staircases make a rectangle
      const n = 8, u = S * 0.95 / (n + 1), x0 = 40, y0 = 10, st = [], lb = [];
      for (let c = 0; c < n; c++) {
        const k = c + 1, x = x0 + c * u, bot = y0 + (n + 1) * u;
        st.push(colored(rect(x, bot - k * u, u, k * u), BIG_INKS.a), colored(quick(rect(x, y0, u, (n + 1 - k) * u)), BIG_INKS.c));
        for (let j = 1; j < k; j++) st.push(colored(quick([[x, bot - j * u], [x + u, bot - j * u]]), BIG_INKS.a));
        st.push(...hatch(x, bot - k * u, u, k * u, 6).map(h => colored(h, BIG_INKS.a)));
        for (let j = 1; j < n + 1 - k; j++) st.push(colored(quick([[x, y0 + j * u], [x + u, y0 + j * u]]), BIG_INKS.c));
        lb.push({ t: String(k), x: x + u / 2 - 4, y: bot + 20 });
      }
      lb.push({ t: 'n + 1', x: x0 - 38, y: y0 + (n + 1) * u / 2 }, { t: 'n', x: x0 + n * u / 2 - 4, y: y0 - 4 + (n + 1) * u + 42 });
      return { lines: ['Adding 1 to n (Gauss)', '1 + 2 + 3 + … + n = n(n + 1) / 2', 'two copies of the staircase make an n × (n+1) rectangle', '1 + 2 + … + 100 = 5050', '(young Gauss, supposedly, in seconds)'],
        fig: { w: x0 + n * u + 20, h: y0 + (n + 1) * u + 50, strokes: st, labels: lb } };
    },
  ];

  /* ---------- each big wipe is one topic: four panels about the same equation ---------- */
  const plotAxes = (fw, fh, X0, X1, Y0, Y1) => {
    const mx = x => (x - X0) / (X1 - X0) * fw, my = y => fh - (y - Y0) / (Y1 - Y0) * fh, st = [];
    if (Y0 <= 0 && Y1 >= 0) st.push(...arrow(0, my(0), fw, my(0)));
    if (X0 <= 0 && X1 >= 0) st.push(...arrow(mx(0), fh, mx(0), 0));
    return { mx, my, st };
  };
  const curveOf = (f, a, b, mx, my, Y0, Y1, ink, n = 180) => { // split where it leaves the plot
    const out = []; let cur = [];
    for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n, y = f(x); if (isFinite(y) && y >= Y0 && y <= Y1) cur.push([mx(x), my(y)]); else { if (cur.length > 1) out.push(cur); cur = []; } }
    if (cur.length > 1) out.push(cur);
    return ink ? out.map(s => colored(s, ink)) : out;
  };
  const arcArrow = (cx, cy, r, a0, a1, ink) => { // an arc with an arrowhead at its end
    const p = []; for (let i = 0; i <= 24; i++) { const a = a0 + (a1 - a0) * i / 24; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    const [x1, y1] = p[p.length - 3], [x2, y2] = p[p.length - 1];
    return [colored(p, ink), colored(arrow(x1, y1, x2, y2)[1], ink)];
  };
  const fact = n => n < 2 ? 1 : n * fact(n - 1);
  const { a: IA, b: IB, c: IC, d: ID } = BIG_INKS;

  const TOPIC_PANELS = {
    pythag: [
      S => { // rearrangement proof
        const u = S / 9, st = [], lb = [], P = (x, y) => [10 + x * u, 10 + y * u];
        st.push([P(0, 0), P(7, 0), P(7, 7), P(0, 7), P(0, 0)], colored([P(3, 0), P(7, 3), P(4, 7), P(0, 4), P(3, 0)], IC));
        for (const [t, x, y] of [['a', 1.5, -0.3], ['b', 5, -0.3], ['a', 7.35, 1.6], ['b', 7.35, 5.1], ['a', 5.5, 7.65], ['b', 2, 7.65], ['a', -0.45, 5.6], ['b', -0.45, 2.1]]) lb.push({ t, x: P(x, y)[0] - 4, y: P(x, y)[1] + 6 });
        lb.push({ t: 'c²', x: P(3.5, 3.5)[0] - 8, y: P(3.5, 3.5)[1] + 6 });
        for (const [x, y] of [[1, 1.33], [5.67, 1], [6, 5.67], [1.33, 6]]) lb.push({ t: '½ab', x: P(x, y)[0] - 14, y: P(x, y)[1] + 6 });
        return { lines: ['Proof by rearranging', '(a + b)² = c² + 4 · ½ab', 'a² + 2ab + b² = c² + 2ab   ⇒   a² + b² = c²'], fig: { w: 7 * u + 30, h: 7 * u + 30, strokes: st, labels: lb } };
      },
      S => { // distance formula
        const fw = S * 1.2, fh = S * 0.9, { mx, my, st } = plotAxes(fw, fh, -0.5, 6.5, -0.5, 5.2), lb = [];
        for (let i = 1; i <= 6; i++) st.push(quick([[mx(i), my(0) - 3], [mx(i), my(0) + 3]]));
        for (let i = 1; i <= 5; i++) st.push(quick([[mx(0) - 3, my(i)], [mx(0) + 3, my(i)]]));
        st.push(...dashed(mx(1), my(1), mx(5), my(1), 5).map(s => colored(s, IA)), ...dashed(mx(5), my(1), mx(5), my(4), 5).map(s => colored(s, IB)), colored([[mx(1), my(1)], [mx(5), my(4)]], ID), dot(mx(1), my(1)), dot(mx(5), my(4)));
        lb.push({ t: '(1, 1)', x: mx(1) - 20, y: my(1) + 20 }, { t: '(5, 4)', x: mx(5) + 6, y: my(4) - 6 }, { t: 'Δx = 4', x: mx(3) - 18, y: my(1) + 20 }, { t: 'Δy = 3', x: mx(5) + 8, y: my(2.5) }, { t: 'd = 5', x: mx(2.6) - 30, y: my(2.6) - 6 });
        return { lines: ['Distance between two points', 'd = √(Δx² + Δy²)', 'from (1, 1) to (5, 4):  √(16 + 9) = 5'], fig: { w: fw, h: fh, strokes: st, labels: lb } };
      },
      S => { // spiral of Theodorus
        const u = S * 0.12, c = [S * 0.5, S * 0.5], st = [], lb = [];
        let p = [1, 0]; const pts = [[0, 0], p];
        for (let n = 1; n <= 11; n++) { const r = Math.hypot(...p); p = [p[0] - p[1] / r, p[1] + p[0] / r]; pts.push(p); }
        const S2 = ([x, y]) => [c[0] + x * u, c[1] - y * u];
        for (let n = 1; n < pts.length; n++) st.push(quick([S2(pts[0]), S2(pts[n])]));
        st.push(colored(pts.slice(1).map(S2), ID));
        for (let n = 2; n <= 6; n++) { const q = S2(pts[n]); lb.push({ t: n === 4 ? '2' : `√${n}`, x: (q[0] + c[0]) / 2 - 8, y: (q[1] + c[1]) / 2 + 4 }); }
        lb.push({ t: '1', x: S2([0.5, 0])[0] - 3, y: c[1] + 16 });
        return { lines: ['Spiral of Theodorus', 'each step:  1² + (√n)² = (√(n+1))²', '√2, √3, 2, √5, …  built from right triangles'], fig: { w: S, h: S, strokes: st, labels: lb } };
      },
    ],
    euler: [
      S => { // Taylor series of cos
        const fw = S * 1.4, fh = S * 0.8, Y0 = -2.4, Y1 = 2.4, { mx, my, st } = plotAxes(fw, fh, -7, 7, Y0, Y1);
        st.push(...curveOf(Math.cos, -7, 7, mx, my, Y0, Y1));
        [[2, IA], [6, IB], [10, IC]].forEach(([d, ink]) => st.push(...curveOf(x => { let s = 0; for (let k = 0; 2 * k <= d; k++) s += (-1) ** k * x ** (2 * k) / fact(2 * k); return s; }, -7, 7, mx, my, Y0, Y1, ink)));
        return { lines: ['Split the series in two', 'e^(iθ) = 1 + iθ − θ²/2! − iθ³/3! + θ⁴/4! + …', 'real part:  1 − θ²/2! + θ⁴/4! − …  =  cos θ', 'imaginary part:  θ − θ³/3! + θ⁵/5! − …  =  sin θ'],
          fig: { w: fw, h: fh, strokes: st, labels: [{ t: 'cos x', x: mx(-6.2), y: my(1.6) }, { t: 'up to x²', x: mx(1.6), y: my(-1.9) }, { t: 'x⁶', x: mx(3.6), y: my(-2.1) }, { t: 'x¹⁰', x: mx(5.2), y: my(2.1) }] } };
      },
      S => { // multiplying by i rotates
        const u = S * 0.15, cx = 3.4 * u, cy = 3.4 * u, st = [], lb = [];
        st.push(...arrow(cx - 3.3 * u, cy, cx + 3.3 * u, cy), ...arrow(cx, cy + 3.3 * u, cx, cy - 3.3 * u));
        st.push(quick(ell(cx, cy, u, u, 0, TAU, 60)));
        for (let k = 0; k < 4; k++) { st.push(...arcArrow(cx, cy, u * 1.25, -k * Math.PI / 2 - 0.25, -(k + 1) * Math.PI / 2 + 0.25, IA)); st.push(dot(cx + u * Math.cos(-k * Math.PI / 2), cy + u * Math.sin(-k * Math.PI / 2))); }
        lb.push({ t: '1', x: cx + u + 4, y: cy + 18 }, { t: 'i', x: cx + 6, y: cy - u - 6 }, { t: '−1', x: cx - u - 22, y: cy + 18 }, { t: '−i', x: cx + 6, y: cy + u + 18 }, { t: '×i', x: cx + u * 0.95, y: cy - u * 0.95 });
        const z = [cx + 2 * u, cy - u], iz = [cx - u, cy - 2 * u];
        st.push(colored([[cx, cy], z], ID), colored([[cx, cy], iz], IC), dot(...z), dot(...iz), ...arcArrow(cx, cy, u * 1.9, Math.atan2(-1, 2), Math.atan2(-2, -1), ID));
        lb.push({ t: 'z = 2 + i', x: z[0] + 6, y: z[1] + 4 }, { t: 'iz = −1 + 2i', x: iz[0] - 40, y: iz[1] - 10 }, { t: '90°', x: cx + 0.2 * u, y: cy - 2.1 * u });
        return { lines: ['Multiplying by i turns 90°', 'i·1 = i,  i·i = −1,  i·(−1) = −i,  i·(−i) = 1', 'so e^(iπ/2) = i   and   e^(iπ) = −1'], fig: { w: 6.8 * u, h: 6.8 * u, strokes: st, labels: lb } };
      },
      S => { // cos as two spinning arrows
        const r = S * 0.32, cx = r + 20, cy = r + 20, th = 0.8, st = [], lb = [];
        st.push(...arrow(cx - r - 20, cy, cx + 1.6 * r, cy), ...arrow(cx, cy + r + 20, cx, cy - r - 20), quick(ell(cx, cy, r, r, 0, TAU, 90)));
        const a = [cx + r * Math.cos(th), cy - r * Math.sin(th)], b = [cx + r * Math.cos(th), cy + r * Math.sin(th)], s = [cx + 2 * r * Math.cos(th), cy];
        st.push(...arrow(cx, cy, ...a).map(q => colored(q, IA)), ...arrow(cx, cy, ...b).map(q => colored(q, IC)), ...dashed(...a, ...s, 5), ...dashed(...b, ...s, 5), ...arrow(cx, cy + 3, s[0], cy + 3).map(q => colored(q, ID)));
        st.push(...arcArrow(cx, cy, r * 0.3, -0.05, -th, IA), ...arcArrow(cx, cy, r * 0.3, 0.05, th, IC));
        lb.push({ t: 'e^(iθ)', x: a[0] + 6, y: a[1] - 4 }, { t: 'e^(−iθ)', x: b[0] + 6, y: b[1] + 14 }, { t: '2 cos θ', x: s[0] - 20, y: cy + 24 });
        return { lines: ['cos and sin from e^(iθ)', 'cos θ = (e^(iθ) + e^(−iθ)) / 2', 'sin θ = (e^(iθ) − e^(−iθ)) / 2i'], fig: { w: cx + 1.7 * r, h: 2 * r + 40, strokes: st, labels: lb } };
      },
    ],
    fourier: [
      S => { // the harmonics, one per row
        const fw = S * 1.3, rh = S * 0.2, X = 4 * Math.PI, st = [], lb = [], ox = 90;
        const rows = [[x => Math.sin(x), 'sin x', IA], [x => Math.sin(3 * x) / 3, '+ sin 3x / 3', IB], [x => Math.sin(5 * x) / 5, '+ sin 5x / 5', IC], [x => Math.sin(x) + Math.sin(3 * x) / 3 + Math.sin(5 * x) / 5, '= sum', ID]];
        rows.forEach(([f, name, ink], r) => {
          const y0 = rh * (r + 0.5); st.push(quick([[ox, y0], [ox + fw, y0]]));
          const p = []; for (let i = 0; i <= 200; i++) { const x = X * i / 200; p.push([ox + fw * i / 200, y0 - f(x) * rh * 0.42]); }
          st.push(colored(p, ink)); lb.push({ t: name, x: 0, y: y0 + 6 });
        });
        return { lines: ['The pieces', 'sin x  +  sin 3x / 3  +  sin 5x / 5  + …'], fig: { w: ox + fw, h: rh * 4, strokes: st, labels: lb } };
      },
      S => { // the spectrum
        const fw = S * 1.2, fh = S * 0.75, { mx, my, st } = plotAxes(fw, fh, 0, 13, 0, 1.2), lb = [];
        for (let k = 1; k <= 11; k += 2) { st.push(colored(rect(mx(k) - 7, my(1 / k), 14, my(0) - my(1 / k)), IA), ...hatch(mx(k) - 7, my(1 / k), 14, my(0) - my(1 / k), 5).map(h => colored(h, IA))); lb.push({ t: String(k), x: mx(k) - 4, y: my(0) + 20 }); }
        lb.push({ t: '1', x: mx(1) - 3, y: my(1) - 8 }, { t: '1/3', x: mx(3) - 9, y: my(1 / 3) - 8 }, { t: '1/5', x: mx(5) - 9, y: my(1 / 5) - 8 }, { t: 'frequency', x: fw - 80, y: my(0) - 10 }, { t: 'amplitude', x: mx(0) + 8, y: 12 });
        return { lines: ['Its spectrum', 'only odd harmonics, amplitude 4 / (πk)', 'what an equalizer shows you'], fig: { w: fw, h: fh + 26, strokes: st, labels: lb } };
      },
      S => { // a sawtooth the same way
        const fw = S * 1.4, fh = S * 0.75, X = 2 * Math.PI, Y0 = -3.8, Y1 = 3.8, { mx, my, st } = plotAxes(fw, fh, -X, X, Y0, Y1);
        for (const k of [-1, 0, 1]) { const a = Math.max(-X, (2 * k - 1) * Math.PI), b = Math.min(X, (2 * k + 1) * Math.PI); if (b > a) st.push(...dashed(mx(a), my(a - 2 * k * Math.PI), mx(b), my(b - 2 * k * Math.PI), 6)); }
        [[3, IA], [14, IC]].forEach(([n, ink]) => st.push(...curveOf(x => { let s = 0; for (let k = 1; k <= n; k++) s += 2 * (-1) ** (k + 1) * Math.sin(k * x) / k; return s; }, -X, X, mx, my, Y0, Y1, ink, 300)));
        return { lines: ['Same idea, another shape', 'sawtooth:  x = 2 Σ (−1)^(k+1) sin(kx) / k', 'any repeating wave is a sum of sines'],
          fig: { w: fw, h: fh, strokes: st, labels: [{ t: '3 terms', x: mx(-5.8), y: my(3.2) }, { t: '14 terms', x: mx(0.6), y: my(3.4) }] } };
      },
    ],
    bell: [
      S => { // Galton board
        const dx = S * 0.1, dy = S * 0.075, cx = S * 0.5 + 10, y0 = 30, st = [], lb = [];
        st.push([[cx - 1.1 * dx, 4], [cx - 0.3 * dx, y0 - 10]], [[cx + 1.1 * dx, 4], [cx + 0.3 * dx, y0 - 10]]);
        for (let j = 0; j < 8; j++) for (let k = 0; k <= j; k++) st.push(dot(cx + (k - j / 2) * dx, y0 + j * dy));
        const binTop = y0 + 8 * dy, hmax = S * 0.38;
        for (let k = 0; k <= 9; k++) st.push(quick([[cx + (k - 4.5) * dx, binTop], [cx + (k - 4.5) * dx, binTop + hmax + 6]]));
        st.push([[cx - 4.5 * dx, binTop + hmax + 6], [cx + 4.5 * dx, binTop + hmax + 6]]);
        for (let k = 0; k <= 8; k++) { const h = fact(8) / fact(k) / fact(8 - k) / 70 * hmax; if (h > 1) st.push(...hatch(cx + (k - 4.5) * dx + 2, binTop + hmax + 6 - h, dx - 4, h, 4).map(q => colored(q, IA))); }
        for (const ink of [IC, ID, IB]) { let x = cx; const p = [[cx, y0 - 14]]; for (let j = 0; j < 8; j++) { p.push([x, y0 + j * dy - 5]); x += (Math.random() < 0.5 ? -0.5 : 0.5) * dx; } p.push([x, binTop + hmax]); st.push(colored(p, ink)); }
        return { lines: ['Galton board', 'every ball bounces left or right, 50/50, at each peg', 'the piles at the bottom make the bell curve'], fig: { w: 9 * dx + 30, h: binTop + hmax + 14, strokes: st, labels: lb } };
      },
      S => { // changing sigma
        const fw = S * 1.4, fh = S * 0.8, Y0 = 0, Y1 = 0.9, { mx, my, st } = plotAxes(fw, fh, -5, 5, Y0, Y1);
        [[0.5, IC], [1, ID], [2, IA]].forEach(([s, ink]) => st.push(...curveOf(x => Math.exp(-x * x / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI)), -5, 5, mx, my, Y0, Y1, ink)));
        return { lines: ['Changing σ', 'φ(x) = e^(−(x − μ)² / 2σ²) / (σ√(2π))', 'small σ: tall and narrow · big σ: low and wide', 'the area is always 1'],
          fig: { w: fw, h: fh, strokes: st, labels: [{ t: 'σ = ½', x: mx(0.5), y: my(0.78) }, { t: 'σ = 1', x: mx(1.1), y: my(0.3) }, { t: 'σ = 2', x: mx(2.6), y: my(0.14) }] } };
      },
      S => { // why sqrt(pi): the polar trick
        const u = S * 0.25, c = u * 1.9, st = [], lb = [];
        st.push(...arrow(c - 1.8 * u, c, c + 1.8 * u, c), ...arrow(c, c + 1.8 * u, c, c - 1.8 * u));
        for (const v of [0.9, 0.7, 0.5, 0.3, 0.1]) st.push(quick(ell(c, c, u * Math.sqrt(-Math.log(v)), u * Math.sqrt(-Math.log(v)), 0, TAU, 70)));
        const r1 = 0.82 * u, r2 = 0.98 * u;
        st.push(colored(ell(c, c, r1, r1, 0, TAU, 80), IC), colored(ell(c, c, r2, r2, 0, TAU, 80), IC));
        for (let a = 0; a < TAU; a += 0.16) st.push(colored(quick([[c + r1 * Math.cos(a), c + r1 * Math.sin(a)], [c + r2 * Math.cos(a + 0.08), c + r2 * Math.sin(a + 0.08)]]), IC));
        lb.push({ t: 'ring: 2πr dr', x: c + r2 * 0.75, y: c - r2 * 0.8 }, { t: 'x', x: c + 1.7 * u, y: c + 20 }, { t: 'y', x: c + 8, y: c - 1.7 * u });
        return { lines: ['Why √π?', 'I² = ∫∫ e^(−(x² + y²)) dx dy', '= ∫₀^∞ e^(−r²) · 2πr dr = π', 'so  I = ∫ e^(−x²) dx = √π'], fig: { w: 3.8 * u + 60, h: 3.8 * u, strokes: st, labels: lb } };
      },
    ],
    calc: [
      S => { // Taylor series of sin
        const fw = S * 1.4, fh = S * 0.8, Y0 = -2.2, Y1 = 2.2, { mx, my, st } = plotAxes(fw, fh, -7, 7, Y0, Y1);
        st.push(...curveOf(Math.sin, -7, 7, mx, my, Y0, Y1));
        [[1, IA], [3, IB], [5, ID], [9, IC]].forEach(([d, ink]) => st.push(...curveOf(x => { let s = 0; for (let k = 0; 2 * k + 1 <= d; k++) s += (-1) ** k * x ** (2 * k + 1) / fact(2 * k + 1); return s; }, -7, 7, mx, my, Y0, Y1, ink)));
        return { lines: ['Taylor series', 'sin x = x − x³/3! + x⁵/5! − x⁷/7! + …', 'derivatives at one point rebuild the whole curve'],
          fig: { w: fw, h: fh, strokes: st, labels: [{ t: 'sin x', x: mx(-6.4), y: my(1.5) }, { t: 'x', x: mx(1.4), y: my(2) }, { t: 'up to x⁹', x: mx(3.7), y: my(-1.6) }] } };
      },
    ],
    golden: [
      S => { // Fibonacci ratios settling on phi
        const fw = S * 1.3, fh = S * 0.7, X0 = 0, X1 = 12, Y0 = 0.8, Y1 = 2.2, mx = x => 30 + (x - X0) / (X1 - X0) * (fw - 30), my = y => fh - (y - Y0) / (Y1 - Y0) * fh, st = [], lb = [];
        st.push(...arrow(30, fh, fw, fh), ...arrow(30, fh, 30, 0));
        const F = [1, 1]; for (let i = 0; i < 12; i++) F.push(F[F.length - 1] + F[F.length - 2]);
        const pts = []; for (let n = 1; n <= 11; n++) pts.push([mx(n), my(F[n] / F[n - 1])]);
        const phi = (1 + Math.sqrt(5)) / 2;
        st.push(...dashed(30, my(phi), fw, my(phi), 6).map(s => colored(s, ID)), colored(pts, IA), ...pts.map(p => colored(dot(...p), IA)));
        lb.push({ t: 'φ ≈ 1.618', x: fw - 70, y: my(phi) - 8 }, { t: '1', x: 6, y: my(1) + 5 }, { t: '2', x: 6, y: my(2) + 5 }, { t: 'n', x: fw - 10, y: fh + 18 });
        return { lines: ['Fibonacci ratios', '1/1, 2/1, 3/2, 5/3, 8/5, 13/8, …  →  φ', 'φ = 1 + 1 / (1 + 1 / (1 + 1 / (1 + …)))'], fig: { w: fw, h: fh + 24, strokes: st, labels: lb } };
      },
      S => { // the pentagon and its star
        const rp = S * 0.4, c = rp + 16, V = []; for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + k * TAU / 5; V.push([c + rp * Math.cos(a), c + rp * Math.sin(a)]); }
        const st = [[...V, V[0]], colored([V[0], V[2], V[4], V[1], V[3], V[0]], ID)];
        const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m1 = mid(V[1], V[2]), m2 = mid(V[0], V[2]);
        return { lines: ['Inside a pentagon', 'diagonal / side = φ', 'the star is full of golden ratios'],
          fig: { w: 2 * c, h: 2 * c, strokes: st, labels: [{ t: 'side 1', x: m1[0] + 8, y: m1[1] + 14 }, { t: 'diagonal φ', x: m2[0] + 6, y: m2[1] }] } };
      },
      S => { // the golden cut and nested rectangles
        const L = S * 1.2, a = L / ((1 + Math.sqrt(5)) / 2), st = [], lb = [];
        st.push([[10, 20], [10 + L, 20]], quick([[10, 14], [10, 26]]), quick([[10 + a, 14], [10 + a, 26]]), quick([[10 + L, 14], [10 + L, 26]]));
        lb.push({ t: 'a', x: 10 + a / 2, y: 12 }, { t: 'b', x: 10 + a + (L - a) / 2, y: 12 }, { t: 'a + b', x: 10 + L / 2 - 16, y: 46 });
        let x = 10, y = 64, w = L, h = L / ((1 + Math.sqrt(5)) / 2);
        st.push(colored(rect(x, y, w, h), IA));
        for (let i = 0; i < 7; i++) {
          if (i % 4 === 0) { st.push(colored([[x + h, y], [x + h, y + h]], IA)); x += h; w -= h; }
          else if (i % 4 === 1) { st.push(colored([[x, y + w], [x + w, y + w]], IA)); y += w; h -= w; }
          else if (i % 4 === 2) { st.push(colored([[x + w - h, y], [x + w - h, y + h]], IA)); w -= h; }
          else { st.push(colored([[x, y + h - w], [x + w, y + h - w]], IA)); h -= w; }
        }
        return { lines: ['The golden cut', 'a / b = (a + b) / a = φ', 'cut a square off a golden rectangle → another golden rectangle'], fig: { w: L + 20, h: 64 + L / 1.618 + 10, strokes: st, labels: lb } };
      },
    ],
    proj: [
      S => { // velocity pieces along one throw
        const fw = S * 1.4, fh = S * 0.6, base = fh + 10, mx = x => 14 + x * (fw - 40), my = y => base - y / 0.27 * (fh - 20), st = [], lb = [], c = Math.SQRT1_2;
        st.push(...arrow(0, base, fw, base));
        const path = []; for (let i = 0; i <= 80; i++) { const t = Math.SQRT2 * i / 80; path.push([mx(c * t), my(c * t - t * t / 2)]); }
        st.push(path);
        const k = S * 0.22;
        for (const f of [0, 0.25, 0.5, 0.75, 1]) {
          const t = Math.SQRT2 * f, x = mx(c * t), y = my(c * t - t * t / 2), vy = c - t;
          st.push(...arrow(x, y, x + c * k, y).map(q => colored(q, IA)));
          if (Math.abs(vy) > 0.05) st.push(...arrow(x, y, x, y - vy * k).map(q => colored(q, IC)));
          st.push(dot(x, y));
        }
        lb.push({ t: 'vₓ (same every time)', x: mx(0.35), y: base + 22 }, { t: 'v_y', x: mx(0.02) + 6, y: my(0) - c * k - 6 });
        return { lines: ['Velocity along the path', 'vₓ = v cos θ never changes', 'v_y = v sin θ − g t shrinks, hits zero, then grows downward'], fig: { w: fw, h: base + 30, strokes: st, labels: lb } };
      },
      S => { // range vs angle
        const fw = S * 1.3, fh = S * 0.75, Y0 = 0, Y1 = 1.15, { mx, my, st } = plotAxes(fw, fh, 0, 95, Y0, Y1);
        st.push(...curveOf(t => Math.sin(2 * t * Math.PI / 180), 0, 90, mx, my, Y0, Y1, ID));
        st.push(...dashed(mx(45), my(0), mx(45), my(1), 5), ...dashed(mx(15), my(0.5), mx(75), my(0.5), 5).map(s => colored(s, IA)), dot(mx(45), my(1)), colored(dot(mx(15), my(0.5)), IA), colored(dot(mx(75), my(0.5)), IA));
        const lb = [0, 45, 90].map(d => ({ t: `${d}°`, x: mx(d) - 8, y: my(0) + 20 }));
        lb.push({ t: 'max', x: mx(45) + 6, y: my(1) - 6 }, { t: '15° and 75° tie', x: mx(30), y: my(0.5) + 20 }, { t: 'range', x: mx(0) + 8, y: 14 });
        return { lines: ['Range vs. launch angle', 'R(θ) = v² sin 2θ / g', 'peak at 45°, and θ ties with 90° − θ'], fig: { w: fw, h: fh + 26, strokes: st, labels: lb } };
      },
      S => { // energy trading places
        const fw = S * 1.3, bh = S * 0.45, st = [], lb = [], c = Math.SQRT1_2;
        const fs = [0, 0.25, 0.5, 0.75, 1], gap = fw / 5;
        fs.forEach((f, i) => {
          const t = Math.SQRT2 * f, y = c * t - t * t / 2, pe = y / 0.25 * 0.5, x = 20 + i * gap, top = 20;
          const hPE = pe * bh, hKE = bh - hPE;
          st.push(colored(rect(x, top + hKE, gap * 0.5, hPE + 0.01), IA), colored(rect(x, top, gap * 0.5, hKE), IC));
          st.push(...hatch(x, top + hKE, gap * 0.5, hPE + 0.01, 5).map(q => colored(q, IA)));
          lb.push({ t: ['launch', '', 'top', '', 'land'][i], x: x, y: top + bh + 22 });
        });
        st.push(...dashed(10, 20, fw, 20, 6));
        lb.push({ t: 'KE', x: fw + 4, y: 50 }, { t: 'PE', x: fw + 4, y: 20 + bh * 0.85 }, { t: 'total stays level', x: fw * 0.3, y: 12 });
        return { lines: ['Energy is conserved', '½ m v² + m g y = constant', 'height is traded for speed, then back again'], fig: { w: fw + 40, h: bh + 50, strokes: st, labels: lb } };
      },
    ],
    box: [
      S => { // probability densities
        const L = S * 1.2, rh = S * 0.24, x0 = 50, st = [], lb = [];
        [1, 2, 3].forEach((n, r) => {
          const y0 = rh * (r + 1), p = [];
          st.push([[x0, y0 - rh * 0.85], [x0, y0], [x0 + L, y0], [x0 + L, y0 - rh * 0.85]]);
          for (let i = 0; i <= 90; i++) p.push([x0 + L * i / 90, y0 - Math.sin(n * Math.PI * i / 90) ** 2 * rh * 0.75]);
          st.push(colored(p, [IA, IB, ID][r]));
          for (let i = 2; i < 90; i += 3) { const yy = y0 - Math.sin(n * Math.PI * i / 90) ** 2 * rh * 0.75; if (y0 - yy > 2) st.push(colored(quick([[x0 + L * i / 90, y0], [x0 + L * i / 90, yy]]), [IA, IB, ID][r])); }
          lb.push({ t: `n = ${n}`, x: 0, y: y0 - rh * 0.3 });
        });
        lb.push({ t: 'never here!', x: x0 + L / 2 - 30, y: rh * 2 + 18 });
        return { lines: ['Where you might find it', '|ψₙ(x)|² = (2/L) sin²(nπx / L)', 'for n = 2, never in the very middle'], fig: { w: x0 + L + 10, h: rh * 3 + 24, strokes: st, labels: lb } };
      },
      S => { // energy ladder and a photon
        const k = S * 0.8 / 16, base = 17 * k, w = S * 0.6, x0 = 50, st = [], lb = [];
        for (let n = 1; n <= 4; n++) { const y = base - n * n * k; st.push([[x0, y], [x0 + w, y]]); lb.push({ t: n === 1 ? 'E₁' : `${n * n}E₁`, x: 0, y: y + 5 }); }
        const yl = n => base - n * n * k;
        st.push(...arrow(x0 + w * 0.3, yl(3), x0 + w * 0.3, yl(1)).map(q => colored(q, IC)), ...arrow(x0 + w * 0.65, yl(2), x0 + w * 0.65, yl(1)).map(q => colored(q, IA)));
        const wig = (xa, y, len, ink, f) => { const p = []; for (let i = 0; i <= 60; i++) p.push([xa + len * i / 60, y + 5 * Math.sin(i / 60 * f * TAU)]); return [colored(p, ink), colored(arrow(xa + len - 6, y, xa + len + 2, y)[1], ink)]; };
        st.push(...wig(x0 + w * 0.32, yl(2) + 4, S * 0.55, IC, 9), ...wig(x0 + w * 0.67, yl(1) - 10, S * 0.45, IA, 4));
        lb.push({ t: 'ΔE = 8E₁ (bluer)', x: x0 + w * 0.35 + S * 0.15, y: yl(2) - 10 }, { t: 'ΔE = 3E₁ (redder)', x: x0 + w * 0.7 + S * 0.05, y: yl(1) - 22 });
        return { lines: ['Jumping between levels', 'ΔE = E₃ − E₁ = 8E₁', 'the drop leaves as light:  ΔE = h f'], fig: { w: x0 + w + S * 0.6, h: base + 10, strokes: st, labels: lb } };
      },
      S => { // bigger box, lower energy
        const L = S * 0.55, h = S * 0.4, st = [], lb = [];
        const boxW = (x0, len, ink, lab) => { st.push([[x0, 10], [x0, 10 + h], [x0 + len, 10 + h], [x0 + len, 10]]); const p = []; for (let i = 0; i <= 60; i++) p.push([x0 + len * i / 60, 10 + h * 0.7 - Math.sin(Math.PI * i / 60) * h * 0.45]); st.push(colored(p, ink)); lb.push({ t: lab, x: x0 + len / 2 - 6, y: 10 + h + 22 }); };
        boxW(10, L, IA, 'L'); boxW(L + 50, 2 * L, ID, '2L');
        lb.push({ t: 'E', x: 10 + L / 2 - 4, y: 6 }, { t: 'E / 4', x: L + 50 + L - 12, y: 6 });
        return { lines: ['Bigger box, lower energy', 'Eₙ ∝ 1 / L²', 'double the box → a quarter of the energy'], fig: { w: 3 * L + 70, h: h + 40, strokes: st, labels: lb } };
      },
    ],
    gauss: [
      S => { // pair them up
        const n = 10, gap = S * 1.3 / n, base = S * 0.5, st = [], lb = [];
        for (let k = 1; k <= n; k++) lb.push({ t: String(k), x: 14 + (k - 1) * gap, y: base + 8 });
        for (let k = 1; k <= 5; k++) {
          const xa = 20 + (k - 1) * gap, xb = 20 + (n - k) * gap, r = (xb - xa) / 2, c = (xa + xb) / 2, ink = [IA, IB, ID, IC, '#ece8dc'][k - 1];
          st.push(colored(ell(c, base - 14, r, r * 0.55, Math.PI, Math.PI, 40), ink));
          if (k === 1) lb.push({ t: '11', x: c - 8, y: base - 14 - r * 0.55 - 6 });
        }
        return { lines: ['Pair them up', '1 + 10 = 2 + 9 = 3 + 8 = … = 11', '5 pairs × 11 = 55'], fig: { w: S * 1.3 + 30, h: base + 20, strokes: st, labels: lb } };
      },
      S => { // triangular numbers as dots
        const d = S * 0.07, st = [], lb = []; let x = 10;
        for (let n = 1; n <= 5; n++) {
          for (let r = 0; r < n; r++) for (let c = 0; c <= r; c++) st.push(colored(dot(x + (c - r / 2) * d + (n / 2) * d, 10 + r * d), [IA, IB, ID, IC, '#ece8dc'][n - 1]));
          lb.push({ t: String(n * (n + 1) / 2), x: x + (n / 2) * d - 6, y: 10 + 5 * d + 14 });
          x += (n + 1.6) * d;
        }
        return { lines: ['Triangular numbers', 'Tₙ = 1 + 2 + … + n = n(n+1)/2', '1, 3, 6, 10, 15, 21, 28, …'], fig: { w: x + 10, h: 5 * d + 34, strokes: st, labels: lb } };
      },
      S => { // how fast it grows
        const fw = S * 1.3, fh = S * 0.75, Y0 = 0, Y1 = 85, { mx, my, st } = plotAxes(fw, fh, 0, 13, Y0, Y1);
        st.push(...curveOf(x => x * x / 2, 0, 13, mx, my, Y0, Y1).map(q => quick(q)));
        for (let n = 1; n <= 12; n++) st.push(colored(dot(mx(n), my(n * (n + 1) / 2)), IA));
        return { lines: ['How fast it grows', 'Tₙ ≈ n² / 2 for big n', '1 + 2 + … + 100 = 5050'],
          fig: { w: fw, h: fh, strokes: st, labels: [{ t: 'Tₙ', x: mx(10) - 30, y: my(55) - 6 }, { t: 'n²/2', x: mx(12.2), y: my(72) }, { t: 'n', x: fw - 10, y: my(0) + 20 }] } };
      },
    ],
  };
  // a topic is its main board (one of BIGS) plus three more about the same equation
  const BIG_TOPICS = [
    [BIGS[3], ...TOPIC_PANELS.pythag],
    [BIGS[1], ...TOPIC_PANELS.euler],
    [BIGS[0], ...TOPIC_PANELS.fourier],
    [BIGS[2], ...TOPIC_PANELS.bell],
    [S => { // fundamental theorem: a thin strip of area
      const fw = S * 1.3, fh = S * 0.8, Y0 = 0, Y1 = 2.4, { mx, my, st } = plotAxes(fw, fh, 0, 4.2, Y0, Y1), f = x => 1 + 0.55 * Math.sin(1.3 * x) + 0.15 * x;
      st.push(...curveOf(f, 0, 4.1, mx, my, Y0, Y1));
      for (let x = 0.55; x < 2.6; x += 0.07) st.push(colored(quick([[mx(x), my(0)], [mx(x), my(f(x))]]), IA));
      st.push(colored(rect(mx(2.6), my(f(2.6)), mx(2.9) - mx(2.6), my(0) - my(f(2.6))), IC), ...hatch(mx(2.6), my(f(2.6)), mx(2.9) - mx(2.6), my(0) - my(f(2.6)), 4).map(q => colored(q, IC)));
      return { lines: ['Fundamental theorem of calculus', 'd/dx ∫ₐˣ f(t) dt = f(x)', 'the new strip of area is about f(x) · h', '∫ₐᵇ f′(x) dx = f(b) − f(a)'],
        fig: { w: fw, h: fh + 24, strokes: st, labels: [{ t: 'a', x: mx(0.5) - 3, y: my(0) + 20 }, { t: 'x', x: mx(2.58) - 4, y: my(0) + 20 }, { t: 'x+h', x: mx(2.85), y: my(0) + 20 }, { t: 'A(x)', x: mx(1.3), y: my(0.6) }, { t: 'f(x)·h', x: mx(3), y: my(f(2.9)) - 8 }] } };
    }, BIGS[4], BIGS[5], ...TOPIC_PANELS.calc],
    [BIGS[6], ...TOPIC_PANELS.golden],
    [BIGS[7], ...TOPIC_PANELS.proj],
    [BIGS[8], ...TOPIC_PANELS.box],
    [BIGS[9], ...TOPIC_PANELS.gauss],
  ];
  let bigDeck = [];
  /* ---------- full-board drawings that aren't about an equation ---------- */
  const CITY = { London: [-0.1, 51.5], 'New York': [-74, 40.7], Tokyo: [139.7, 35.7], Sydney: [151.2, -33.9], 'São Paulo': [-46.6, -23.5], Cairo: [31.2, 30], Mumbai: [72.9, 19.1], 'Los Angeles': [-118.2, 34], 'Cape Town': [18.4, -33.9], Beijing: [116.4, 39.9] };
  const ROUTES = [['London', 'Tokyo'], ['New York', 'Sydney'], ['Los Angeles', 'Cape Town'], ['São Paulo', 'Beijing'], ['Cairo', 'Los Angeles'], ['Mumbai', 'New York'], ['Sydney', 'London']];
  function greatCircle(a, b, n = 90) {
    const A = ll2v(...a), B = ll2v(...b), om = Math.acos(Math.max(-1, Math.min(1, dot3(A, B)))), out = [];
    for (let i = 0; i <= n; i++) { const t = i / n, s1 = Math.sin((1 - t) * om) / Math.sin(om), s2 = Math.sin(t * om) / Math.sin(om), v = [0, 1, 2].map(k => A[k] * s1 + B[k] * s2); out.push([Math.atan2(v[2], v[0]) * 180 / Math.PI, Math.asin(v[1]) * 180 / Math.PI]); }
    return out;
  }
  const faint = (s, a) => { s.a = a; return s; };
  const fast = (s, f) => { s.fast = f; return s; };
  // a gear outline: n teeth on pitch radius r, turned by th
  const gearPts = (cx, cy, n, r, th) => { const m = 2 * r / n, ro = r + m, ri = r - 1.25 * m, p = [];
    for (let i = 0; i < n; i++) for (const [f, rr] of [[0, ri], [0.12, ri], [0.28, ro], [0.72, ro], [0.88, ri]]) { const a = th + (i + f) * TAU / n; p.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    p.push(p[0]); return p; };

  const DRAWINGS = [
    S => { // the world, with tonight's shadow and a few flights in the air
      const w = S * 1.8, h = w * 0.4, L0 = 80, L1 = -58, X = lon => (lon + 180) / 360 * w, Y = lat => (L0 - lat) / (L0 - L1) * h, st = [];
      st.push(rect(0, 0, w, h));
      for (let lon = -150; lon <= 150; lon += 30) st.push(faint(quick([[X(lon), 0], [X(lon), h]]), 0.25));
      for (const lat of [60, 30, -30]) st.push(faint(quick([[0, Y(lat)], [w, Y(lat)]]), 0.25));
      st.push(colored(faint([[0, Y(0)], [w, Y(0)]], 0.6), SUN));
      for (const lat of [23.44, -23.44]) st.push(...dashed(0, Y(lat), w, Y(lat), 7).map(q => colored(faint(quick(q), 0.4), SUN)));
      for (const c of LAND) {
        if (c.some(([, la]) => la < L1)) continue;
        const p = []; for (let i = 0; i < c.length - 1; i++) { const [a1, b1] = c[i], [a2, b2] = c[i + 1], n = Math.max(1, Math.ceil(Math.max(Math.abs(a2 - a1), Math.abs(b2 - b1)) / 2)); for (let k = 0; k < n; k++) p.push([X(a1 + (a2 - a1) * k / n), Y(b1 + (b2 - b1) * k / n)]); }
        p.push([X(c.at(-1)[0]), Y(c.at(-1)[1])]);
        st.push(fast(colored(p, '#9fd6a8'), 3.5));
      }
      const cr = h * 0.09, ccx = X(-155), ccy = Y(-40); // compass rose
      st.push(circlePts(ccx, ccy, cr), ...arrow(ccx, ccy + cr * 0.6, ccx, ccy - cr * 1.5), quick([[ccx - cr, ccy], [ccx + cr, ccy]]));
      const routes = ROUTES.slice().sort(() => Math.random() - 0.5).slice(0, 3).map(([a, b]) => ({ a, b, path: greatCircle(CITY[a], CITY[b]).map(([lo, la]) => [X(lo), Y(la)]) }));
      const labels = [['North America', -112, 50], ['South America', -68, -12], ['Africa', 14, 8], ['Europe', 8, 49], ['Asia', 88, 50], ['Australia', 122, -24],
        ['Pacific Ocean', -150, 8], ['Atlantic', -42, 25], ['Indian Ocean', 66, -22], ['Arctic Ocean', -10, 76], ['Southern Ocean', 50, -52]].map(([t, lo, la]) => ({ t, x: X(lo), y: Y(la) }));
      labels.push({ t: 'N', x: ccx - 4, y: ccy - cr * 1.6 }, { t: 'equator', x: X(-178), y: Y(0) - 5 });
      const anim = (A, k) => {
        const now = new Date(), day = (now - Date.UTC(now.getUTCFullYear(), 0, 0)) / 864e5, dec = -23.44 * Math.cos(TAU * (day + 10) / 365) * Math.PI / 180;
        const lonS = -((now.getUTCHours() + now.getUTCMinutes() / 60) - 12) * 15, term = [];
        for (let lon = -180; lon <= 180; lon += 3) { const la = Math.atan(-Math.cos((lon - lonS) * Math.PI / 180) / Math.tan(dec)) * 180 / Math.PI; term.push([X(lon), Y(Math.max(L1, Math.min(L0, la)))]); }
        for (const [x, y] of term) A.line(x, y, x, dec > 0 ? h : 0, 0.16, '#5c7fb8'); // night side
        A.path(term, 0.7, SUN, true);
        const sx = X(((lonS + 540) % 360) - 180), sy = Y(dec * 180 / Math.PI), sr = h * 0.025;
        A.ring(sx, sy, sr, 1, SUN); for (let i = 0; i < 8; i++) { const a = k * 0.4 + i * TAU / 8; A.line(sx + Math.cos(a) * sr * 1.5, sy + Math.sin(a) * sr * 1.5, sx + Math.cos(a) * sr * 2.3, sy + Math.sin(a) * sr * 2.3, 0.8, SUN); }
        A.text('sun overhead now', sx + sr * 2.6, sy + 4, 0.7, SUN);
        routes.forEach((r, i) => {
          const u = (k * 0.06 + i / 3) % 1, n = r.path.length - 1, j = Math.floor(u * n), seg = [];
          for (let q = 0; q <= j; q++) if (q === 0 || Math.abs(r.path[q][0] - r.path[q - 1][0]) < w / 2) seg.push(r.path[q]); else { A.path(seg.splice(0), 0.5, '#e8a0a8', true); seg.push(r.path[q]); }
          A.path(seg, 0.5, '#e8a0a8', true);
          const [px, py] = r.path[j]; A.fill(px, py, 3.2, 1, '#e8a0a8'); A.ring(px, py, 6, 0.4, '#e8a0a8');
          for (const c of [r.a, r.b]) { const [cx, cy] = [X(CITY[c][0]), Y(CITY[c][1])]; A.fill(cx, cy, 2.2, 0.9); A.text(c, cx + 5, cy - 4, 0.75); }
        });
      };
      return { lines: ['The world', '7 continents · 5 oceans · 71% of it is water', 'the shaded side is in night right now'], fig: { w, h: h + 6, strokes: st, labels, anim } };
    },

    S => { // the solar system, planets on the move
      const w = S * 1.9, h = w * 0.36, cx = w / 2, cy = h / 2, st = [], N = ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'];
      const P = [0.24, 0.62, 1, 1.88, 11.9, 29.5, 84, 165], size = [2.4, 4, 4.2, 3.2, 10, 8.5, 6, 5.8].map(r => r * S / 480), cols = ['#ece8dc', SUN, '#8fb4e8', '#e07a7a', '#e8a070', SUN, '#9fd6a8', '#8fb4e8'];
      const sr = S * 0.05, rx = N.map((_, i) => sr * 1.8 + (i + 1) * (w / 2 - sr * 1.8 - 12) / 8), ry = rx.map(r => r * 0.34 * (h / 2) / (w / 2) / 0.36);
      st.push(colored(circlePts(cx, cy, sr), SUN));
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; st.push(colored(quick([[cx + Math.cos(a) * sr * 1.2, cy + Math.sin(a) * sr * 1.2], [cx + Math.cos(a) * sr * 1.55, cy + Math.sin(a) * sr * 1.55]]), SUN)); }
      rx.forEach((r, i) => st.push(fast(faint(ell(cx, cy, r, ry[i], R(0, 6), TAU, 60), 0.45), 2)));
      for (let i = 0; i < 60; i++) { const a = R(0, TAU), f = R(0.38, 0.47) * 2 * (w / 2) / w; const rr = (rx[3] + rx[4]) / 2 + R(-0.25, 0.25) * (rx[4] - rx[3]), x = cx + rr * Math.cos(a), y = cy + rr * (ry[3] / rx[3]) * Math.sin(a); st.push(faint(quick([[x, y], [x + 1, y + 1]]), 0.6)); }
      const ph = N.map(() => R(0, TAU));
      const anim = (A, k) => N.forEach((n, i) => {
        const a = ph[i] + k * 0.8 / Math.sqrt(P[i]), x = cx + rx[i] * Math.cos(a), y = cy + ry[i] * Math.sin(a), behind = Math.sin(a) < 0 && Math.abs(x - cx) < sr * 1.3;
        if (behind) return;
        A.fill(x, y, size[i] * 0.45, 0.5, cols[i]); A.ring(x, y, size[i], 1, cols[i]);
        if (n === 'Saturn') A.ellipse(x, y, size[i] * 2, size[i] * 0.6, 1, cols[i]);
        if (n === 'Earth') { const m = k * 3; A.fill(x + Math.cos(m) * size[i] * 2.2, y + Math.sin(m) * size[i] * 0.8, 1.4, 0.9, '#ece8dc'); }
        A.text(n, x + size[i] + 4, y - size[i] - 2, 0.7, cols[i]);
      });
      return { lines: ['The solar system', 'one Sun, eight planets, one asteroid belt', 'Neptune takes 165 years to go round once'], fig: { w, h, strokes: st, labels: [{ t: 'Sun', x: cx - 12, y: cy + sr + 22 }], anim } };
    },

    S => { // DNA, turning
      const w = S * 1.9, h = S * 0.5, cy = h / 2, amp = h * 0.36, f = TAU / (w / 2.2), st = [];
      for (const off of [0, Math.PI]) { const p = []; for (let x = 0; x <= w; x += 6) p.push([x, cy + amp * Math.sin(x * f + off)]); st.push(hide(p)); }
      for (let x = 10; x < w; x += 18) st.push(hide(quick([[x, cy + amp * Math.sin(x * f)], [x, cy - amp * Math.sin(x * f)]])));
      const PAIR = [['A', 'T', '#e8a0a8', '#8fb4e8'], ['G', 'C', SUN, '#9fd6a8']], seq = Array.from({ length: Math.ceil(w / 18) }, () => [pick(PAIR), Math.random() < 0.5]);
      const anim = (A, k) => {
        const ph = k * 1.1;
        seq.forEach(([pr, flip], j) => {
          const x = 10 + j * 18, y1 = cy + amp * Math.sin(x * f + ph), y2 = cy - amp * Math.sin(x * f + ph), depth = Math.cos(x * f + ph), a = 0.35 + 0.65 * Math.abs(depth);
          const [b1, b2, c1, c2] = flip ? [pr[1], pr[0], pr[3], pr[2]] : pr, mid = (y1 + y2) / 2;
          A.line(x, y1, x, mid, a * 0.9, c1); A.line(x, mid, x, y2, a * 0.9, c2);
          if (Math.abs(y1 - y2) > amp * 1.2 && j % 3 === 0) { A.text(b1, x + 3, y1 + (y1 > y2 ? 14 : -6), a * 0.8, c1); }
        });
        for (const off of [0, Math.PI]) { const p = []; for (let x = 0; x <= w; x += 5) p.push([x, cy + amp * Math.sin(x * f + ph + off)]); A.path(p, 1); }
      };
      return { lines: ['DNA', 'A pairs with T, G pairs with C', 'about 3 billion pairs in every cell of you'], fig: { w, h, strokes: st, labels: [], anim } };
    },

    S => { // clockwork: gears that really mesh
      const m = S / 52, spec = [[30, 0], [12, -0.5], [20, 0.9], [9, -0.2], [16, 2.4]], g = [], st = [];
      g.push({ n: spec[0][0], r: m * spec[0][0] / 2, x: 0, y: 0, a: 0, parent: -1 });
      for (let i = 1; i < spec.length; i++) { const [n, ang] = spec[i], p = g[i === 4 ? 0 : i - 1], r = m * n / 2; g.push({ n, r, x: p.x + (p.r + r) * Math.cos(ang), y: p.y + (p.r + r) * Math.sin(ang), a: ang, parent: i === 4 ? 0 : i - 1 }); }
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const q of g) { x0 = Math.min(x0, q.x - q.r - m); x1 = Math.max(x1, q.x + q.r + m); y0 = Math.min(y0, q.y - q.r - m); y1 = Math.max(y1, q.y + q.r + m); }
      for (const q of g) { q.x -= x0 - 6; q.y -= y0 - 6; }
      const angles = th0 => { const th = [th0]; for (let i = 1; i < g.length; i++) { const q = g[i], p = g[q.parent]; th[i] = q.a + Math.PI - Math.PI / q.n - (th[q.parent] - q.a) * p.n / q.n; } return th; };
      const th = angles(0), inks = ['#ece8dc', SUN, '#8fb4e8', '#e8a070', '#9fd6a8'];
      g.forEach((q, i) => { st.push(hide(colored(gearPts(q.x, q.y, q.n, q.r, th[i]), inks[i]))); st.push(colored(circlePts(q.x, q.y, Math.max(3, q.r * 0.18)), inks[i])); });
      const anim = (A, k) => { const t = angles(k * 0.5);
        g.forEach((q, i) => { A.path(gearPts(q.x, q.y, q.n, q.r, t[i]), 1, inks[i]); A.ring(q.x, q.y, q.r * 0.62, 0.45, inks[i]);
          for (let s = 0; s < 4; s++) { const a = t[i] + s * Math.PI / 2; A.line(q.x + Math.cos(a) * q.r * 0.18, q.y + Math.sin(a) * q.r * 0.18, q.x + Math.cos(a) * q.r * 0.62, q.y + Math.sin(a) * q.r * 0.62, 0.6, inks[i]); } });
      };
      return { lines: ['Clockwork', `a ${spec[0][0]}-tooth gear turns a ${spec[1][0]}-tooth gear`, `${(spec[0][0] / spec[1][0]).toFixed(1)}× as fast, the other way round`], fig: { w: x1 - x0 + 12, h: y1 - y0 + 12, strokes: st, labels: [], anim } };
    },

    S => { // sunrise over a lake
      const w = S * 1.9, h = S * 0.78, hz = h * 0.62, st = [];
      const range = (base, peaks, jag) => { const p = [[0, hz]]; for (let x = 0; x <= w; x += w / 60) { let y = base; for (const [px, ph, pw] of peaks) y = Math.min(y, hz - ph * Math.max(0, 1 - Math.abs(x - px) / pw)); p.push([x, y + R(-jag, jag)]); } p.push([w, hz]); return p; };
      const far = range(hz, [[w * 0.12, h * 0.32, w * 0.16], [w * 0.38, h * 0.46, w * 0.2], [w * 0.7, h * 0.4, w * 0.18], [w * 0.92, h * 0.28, w * 0.14]], 2);
      const near = range(hz, [[w * 0.25, h * 0.22, w * 0.2], [w * 0.55, h * 0.27, w * 0.22], [w * 0.83, h * 0.2, w * 0.16]], 1.5), snow = [];
      st.push(hide(fast(colored(far.slice(), '#8fb4e8'), 2)), hide(fast(colored(near.slice(), '#9fd6a8'), 2)));
      for (const [px, ph] of [[w * 0.38, h * 0.46], [w * 0.7, h * 0.4]]) { const s = ph * 0.22, c = [[px - s * 0.9, hz - ph + s], [px - s * 0.3, hz - ph + s * 0.7], [px, hz - ph + s * 1.1], [px + s * 0.4, hz - ph + s * 0.6], [px + s * 0.85, hz - ph + s]]; snow.push(c); st.push(hide(quick(c.slice()))); }
      st.push([[0, hz], [w, hz]]);
      for (let i = 0; i < 18; i++) { const y = hz + 8 + i * (h - hz - 10) / 18, x = R(0, w * 0.8); st.push(faint(quick([[x, y], [x + R(20, 70), y]]), 0.45)); }
      for (const tx of [w * 0.04, w * 0.08, w * 0.94]) { const th = h * R(0.16, 0.22), base = hz + 2; st.push(colored([[tx, base], [tx, base - th * 0.2]], '#e8a070')); for (let l = 0; l < 3; l++) { const y = base - th * (0.2 + l * 0.27), wl = th * (0.32 - l * 0.08); st.push(colored(quick([[tx - wl, y], [tx, y - th * 0.38], [tx + wl, y], [tx - wl, y]]), '#9fd6a8')); } }
      const anim = (A, k) => {
        const t = (k / 45) % 1, sx = w * (0.15 + 0.7 * t), sh = Math.sin(Math.PI * t), sy = hz - sh * h * 0.55, r = h * 0.055;
        if (sh < 0.25) for (let i = 0; i < 14; i++) { const x = (i * 97.3 % 1) * w, y = (i * 53.7 % 1) * hz * 0.6, L = 2 + 2 * Math.sin(k * 2 + i); A.line(x - L, y, x + L, y, (0.25 - sh) * 3); A.line(x, y - L, x, y + L, (0.25 - sh) * 3); }
        if (sy < hz - r * 0.6) {
          A.ring(sx, sy, r, 1, SUN); A.fill(sx, sy, r * 0.5, 0.25, SUN);
          for (let i = 0; i < 12; i++) { const a = k * 0.25 + i * TAU / 12; A.line(sx + Math.cos(a) * r * 1.3, sy + Math.sin(a) * r * 1.3, sx + Math.cos(a) * r * (1.7 + 0.15 * Math.sin(k * 3 + i)), sy + Math.sin(a) * r * (1.7 + 0.15 * Math.sin(k * 3 + i)), 0.8, SUN); }
          for (let i = 0; i < 7; i++) { const y = hz + 8 + i * 9, half = r * (1.2 - i * 0.12) * (0.6 + 0.4 * Math.sin(k * 2 + i)); A.line(sx - half, y, sx + half, y, sh * (1 - i / 8), SUN); }
        }
        // the mountains stand in front of the sun
        A.cover(far); A.path(far, 1, '#8fb4e8'); for (const c of snow) A.path(c, 0.9); A.cover(near); A.path(near, 0.8, '#9fd6a8');
        for (let i = 0; i < 3; i++) { const bx = ((k * 38 + i * w / 3) % (w + 80)) - 40, by = h * 0.18 + i * 14 + Math.sin(k * 1.3 + i) * 6, fl = 5 * Math.sin(k * 7 + i * 2);
          A.line(bx - 7, by - fl, bx, by, 0.85); A.line(bx, by, bx + 7, by - fl, 0.85); }
      };
      return { lines: ['Sunrise over the lake', 'sunlight is 8 min 20 s old when it reaches you'], fig: { w, h, strokes: st, labels: [], anim } };
    },
  ];
  let drawDeck = [], forcedDrawing = null;
  // one big piece fitted into a box of the board (text beside the picture if the box is wide, else above it)
  function makeBig(now, gi, box, full = false) {
    const S = full ? Math.max(300, Math.min(900, box.w * 0.6, box.h * 0.72)) : Math.max(220, Math.min(480, box.w * 0.42, box.h * 0.62)), g = gi(S);
    const size = Math.max(22, Math.min(40, box.w / 26)), T = writeLines(g.lines, size, true), ink = '#ece8dc', strokes = [], labels = [];
    const fig = g.fig, sideW = T.w + 50 + fig.w, belowH = T.h + 24 + fig.h;
    const side = Math.min(box.w / sideW, box.h / Math.max(T.h, fig.h)) > Math.min(box.w / Math.max(T.w, fig.w), box.h / belowH);
    const fx = side ? T.w + 50 : 10, fy = side ? 0 : T.h + 24;
    let t = T.t + 400; const tracks = [];
    for (const s of fig.strokes) {
      const pts = wob(s.map(([x, y]) => [x + fx, y + fy]), 0.6);
      let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const q = s.q || len < 20, d = (q ? Math.max(25, len / 1.4) : Math.max(120, len / R(0.45, 0.6))) / (s.fast || 1);
      strokes.push({ pts, t, d, ink: s.ink || ink, lw: 2.2, hide: s.hide, a: s.a }); t += d + (q ? R(6, 18) : R(60, 160));
      if (!q && !s.hide) tracks.push({ pts, len, ink: s.ink || ink, curvy: s.length >= 6 });
    }
    for (const l of fig.labels) { labels.push(glyph(l.t, l.x + fx, l.y + fy, size * 0.62, t)); t += R(90, 160); }
    const w = Math.max(T.w, fx + fig.w) + 16, h = Math.max(T.h, fy + fig.h) + 16;
    const sc = Math.min(full ? 2.2 : 1.35, (box.w * 0.95) / w, (box.h * 0.93) / h); // fill its share of the board
    if (/[?&]bigdone/.test(location.search)) now -= t + 600; // test: show it already finished
    return { x: box.x + box.w / 2 - w / 2, y: box.y + box.h / 2 - h / 2, w, h, sc, g: -1, big: true, rot: 0, born: now + 500, vx: 0, vy: 0, vr: 0, ph: 0, ink, glyphs: T.glyphs, labels, strokes,
      wipe: true, wild: null, stuntAt: Infinity, stuntDur: 0, drawn: t, hold: 0, fade: R(1600, 2200), blinkP: 3000, am: 1.6, anim: makeAnim(fig, fx, fy, ink, tracks, size * 0.62, true) };
  }
  // four at once, one in each quarter of the board (stacked on narrow screens), all erased together
  function makeBigs(now) { // one topic: its four panels, one per quarter, in reading order
    const want = +(new URLSearchParams(location.search).get('big') || NaN), cols = W > 760 ? 2 : 1, out = [];
    if (!bigDeck.length) bigDeck = BIG_TOPICS.map((_, k) => k).sort(() => Math.random() - 0.5);
    const wantD = new URLSearchParams(location.search).get('draw'), fullBox = { x: W * 0.03, y: H * 0.04, w: W * 0.94, h: H * 0.92 };
    // sometimes the board gets a full drawing of something else entirely (a map, the planets, DNA…)
    let di = forcedDrawing; forcedDrawing = null;
    if (di == null && wantD != null && +wantD >= 0 && +wantD < DRAWINGS.length) di = +wantD;
    if (di == null && forcedTopic == null && !(want >= 0) && Math.random() < 0.25) { if (!drawDeck.length) drawDeck = DRAWINGS.map((_, k) => k).sort(() => Math.random() - 0.5); di = drawDeck.pop(); }
    if (di != null) {
      out.push(makeBig(now, DRAWINGS[di], fullBox, true));
      const end0 = out[0].born + out[0].drawn + R(16000, 20000); out[0].hold = /[?&]bigdone/.test(location.search) ? Infinity : end0 - out[0].born - out[0].drawn;
      return out;
    }
    let ti = forcedTopic ?? bigDeck.pop(); forcedTopic = null;
    if (want >= 0 && want < BIG_TOPICS.length) ti = want;
    const bw = W / cols, bh = H / (4 / cols);
    // now and then: one drawing across the whole board instead of four panels
    if (/[?&]bigfull/.test(location.search) || Math.random() < 0.3) out.push(makeBig(now, pick(BIG_TOPICS[ti]), fullBox, true));
    else BIG_TOPICS[ti].forEach((panel, i) => out.push(makeBig(now + i * R(150, 500), panel, { x: (i % cols) * bw, y: Math.floor(i / cols) * bh, w: bw, h: bh })));
    const end = Math.max(...out.map(it => it.born + it.drawn)) + R(14000, 18000);
    for (const it of out) it.hold = /[?&]bigdone/.test(location.search) ? Infinity : end - it.born - it.drawn;
    return out;
  }
  // the giant eraser: a felt block bigger than anything on the board, scrubbing top to bottom as it crosses
  function drawBigEraser(x, y, tilt, bw, bh) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt);
    ctx.globalAlpha = Math.min(1, BASE_ALPHA * 2.6); ctx.strokeStyle = '#ece8dc'; ctx.fillStyle = BG; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 10) : ctx.rect(-bw / 2, -bh / 2, bw, bh); ctx.fill(); ctx.stroke();
    const felt = bh / 2 - bh * 0.3;
    ctx.beginPath(); ctx.moveTo(-bw / 2, felt); ctx.lineTo(bw / 2, felt); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.globalAlpha = Math.min(1, BASE_ALPHA * 1.8);
    for (let i = 1; i < 7; i++) { const yy = -bh / 2 + i * (felt + bh / 2) / 7; ctx.beginPath(); ctx.moveTo(-bw / 2 + 10, yy); ctx.bezierCurveTo(-bw / 6, yy - 4, bw / 6, yy + 4, bw / 2 - 10, yy); ctx.stroke(); }
    for (let yy = felt + 8; yy < bh / 2 - 4; yy += 7) { ctx.beginPath(); ctx.moveTo(-bw / 2 + 6, yy); ctx.lineTo(bw / 2 - 6, yy + 3); ctx.stroke(); }
    ctx.restore();
  }
  const BIG_TEST = /[?&]big/.test(location.search);
  let big = null, nextBig = 0, dust = [];
  // a wipe can come from any direction: a is the way the eraser travels, cut is measured along it
  function newBig(now) {
    const a = R(0, Math.PI * 2), c = Math.cos(a), s = Math.sin(a), pr = [[0, 0], [W, 0], [0, H], [W, H]];
    const ps = pr.map(([x, y]) => x * c + y * s), qs = pr.map(([x, y]) => -x * s + y * c);
    return { phase: 'erase', t0: now, dur: R(2800, 3400), trail: [], cut: -1e9, a, c, s,
      p0: Math.min(...ps), p1: Math.max(...ps), q0: Math.min(...qs), q1: Math.max(...qs) };
  }
  function gone(it) { // true once the whole item sits on the wiped side
    const w = it.w, h = it.h ?? it.w, cx = it.x + w / 2, cy = it.y + h / 2;
    return cx * big.c + cy * big.s + Math.hypot(w, h) * Math.max(1, it.sc ?? 1) / 2 < big.cut;
  }
  function bigEraseFrame(now) { // returns how far along big.a the board is wiped clean
    const u = Math.min(1, (now - big.t0) / big.dur), span = big.q1 - big.q0;
    const bw = Math.max(110, Math.min(170, W * 0.11)), bh = Math.max(220, Math.min(420, span * 0.48));
    const p = big.p0 - bw + u * (big.p1 - big.p0 + bw * 2), q = big.q0 + bh / 2 + (span - bh) * (0.5 - 0.5 * Math.cos(u * Math.PI * 10));
    const ex = p * big.c - q * big.s, ey = p * big.s + q * big.c, tilt = big.a + Math.sin(u * Math.PI * 20) * 0.08;
    big.trail.push([ex, ey]); if (big.trail.length > 26) big.trail.shift();
    // chalk smear behind it, and dust falling off
    ctx.save(); ctx.strokeStyle = '#ece8dc'; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 1; i < big.trail.length; i++) { ctx.globalAlpha = 0.05 * i / big.trail.length; ctx.lineWidth = bw * 0.8; ctx.beginPath(); ctx.moveTo(...big.trail[i - 1]); ctx.lineTo(...big.trail[i]); ctx.stroke(); }
    if (u < 1) for (let k = 0; k < 4; k++) dust.push({ x: ex + R(-bw / 2, bw / 2), y: ey + R(-bh / 3, bh / 3), vx: R(-30, 30), vy: R(10, 60), life: 1 });
    ctx.restore();
    drawBigEraser(ex, ey, tilt, bw, bh);
    return p - bw * 0.25;
  }
  function drawDust(dt) {
    if (!dust.length) return;
    ctx.save(); ctx.fillStyle = '#ece8dc';
    for (const d of dust) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 120 * dt; d.life -= dt * 0.9; ctx.globalAlpha = Math.max(0, d.life) * 0.35; ctx.fillRect(d.x, d.y, 1.8, 1.8); }
    ctx.restore();
    dust = dust.filter(d => d.life > 0 && d.y < H + 10);
  }

  // chalk doesn't need 120+ fps: cap the redraw (lower on phones) to save battery
  const MIN_MS = window.innerWidth < 600 ? 1000 / 40 - 2 : 1000 / 60 - 2;
  let lastDraw = 0;
  function frame(now) {
    if (!REDUCED && now - lastDraw < MIN_MS) { requestAnimationFrame(frame); return; }
    lastDraw = now;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
    if (!REDUCED) for (const it of items) move(it, dt, now);
    if (!REDUCED) bump(now);
    if (!REDUCED && !big && now > nextBig) big = newBig(now);
    ctx.clearRect(0, 0, W, H);
    if (big && big.phase === 'erase') { // everything left of the eraser is gone
      ctx.save(); ctx.rotate(big.a); ctx.beginPath(); ctx.rect(big.cut, big.q0 - 60, big.p1 - big.cut + 120, big.q1 - big.q0 + 120); ctx.clip(); ctx.rotate(-big.a);
      items = items.filter(it => drawItem(it, now) && !gone(it));
      ctx.restore();
      big.cut = bigEraseFrame(now);
      if (now - big.t0 >= big.dur) { const b = makeBigs(now); items = b.slice(); big = { phase: 'show', items: b }; }
    } else {
      items = items.filter(it => drawItem(it, now));
      if (big && !big.items.some(b => items.includes(b))) { big = null; nextBig = now + 30000; nextSpawn = now + 800; }
    }
    drawDust(dt);
    if (!REDUCED && !big && now >= nextSpawn && items.length < target()) {
      const it = makeItem(now);
      if (it) items.push(it);
      nextSpawn = now + R(400, 1400);
    }
    if (!REDUCED) requestAnimationFrame(frame);
  }

  const SHEET = /[?&]sheet/.test(location.search);
  function start() {
    resize();
    const now = performance.now();
    if (SHEET) { // test sheet: every problem once, fully drawn, standing still
      let x = 10, y = 10, rowH = 0;
      const only = (new URLSearchParams(location.search).get('only') || '').split(',').filter(Boolean).map(Number);
      const CH = /[?&]chars/.test(location.search), SZ = +(new URLSearchParams(location.search).get('z') || 1), yaws = (new URLSearchParams(location.search).get('yaw') || '0.55').split(',').map(Number);
      if (CH) { // test: every character at each yaw, walking in place
        const pickC = (new URLSearchParams(location.search).get('c') || '').split(',').filter(Boolean).map(Number);
        GENS.forEach((_, i) => { if (i < CHAR_START || i >= CHESS_GI || (pickC.length && !pickC.includes(i - CHAR_START))) return; yaws.forEach(yw => {
          const it = makeItem(0, i, [x, y]);
          it.born = now - it.drawn - 1; it.hold = Infinity; it.vx = it.vy = it.vr = 0; it.rot = 0; it.yaw = yw; it.m3t = -1e9; it.fixedYaw = yw;
          if (x + it.w > W / SZ) { x = 10; y += rowH + 20; rowH = 0; it.x = x; it.y = y; }
          x += it.w + 24; rowH = Math.max(rowH, it.h); items.push(it); }); });
      }
      GENS.forEach((_, i) => { if (CH) return;
        if (only.length && !only.includes(i < 0 ? i : (i >= NORMAL_COUNT ? i - NORMAL_COUNT + 1000 : i))) return;
        const it = makeItem(0, i, [x, y]);
        it.born = now - it.drawn - 1; it.hold = Infinity; it.vx = it.vy = it.vr = 0; it.rot = 0;
        if (x + it.w > W) { x = 10; y += rowH + 20; rowH = 0; it.x = x; it.y = y; }
        x += it.w + 24; rowH = Math.max(rowH, it.h); items.push(it);
      });
      document.querySelectorAll('header.top, main, footer').forEach(e => e.style.display = 'none');
      cv.style.opacity = 3; ctx.globalAlpha = 1;
      const loop = t => { ctx.clearRect(0, 0, W, H); ctx.save(); ctx.scale(SZ, SZ); items.forEach(it => drawItem(it, t)); ctx.restore(); requestAnimationFrame(loop); };
      return requestAnimationFrame(loop);
    }
    // Start with a board that is already partly written, so it never looks empty.
    const n = Math.ceil(target() * 0.6);
    for (let i = 0; i < n; i++) {
      const it = makeItem(0);
      if (!it) continue;
      if (REDUCED) { it.born = now - it.drawn - 1; it.hold = Infinity; }
      else { it.born = now - it.drawn - R(0, it.hold * 0.8); }
      items.push(it);
    }
    nextSpawn = now + 400;
    nextBig = now + (BIG_TEST ? 3000 : 30000);
    if (REDUCED) frame(now); else requestAnimationFrame(frame);
  }

  /* ---------- hooks for the "Fetch me" module ---------- */
  let forcedTopic = null;
  window.BOARD = {
    topics: BIG_TOPICS.map(t => t.map(panel => panel(300).lines)), // each topic: its four panels' lines
    games: CHESS_GAMES.map(g => ({ name: g.name, san: g.san.split(' '), result: g.result })),
    quotes: QUOTES,
    drawings: DRAWINGS.map(d => d(300).lines),
    showDrawing(i) { // wipe the board now and draw this across all of it
      if (REDUCED || SHEET) return false;
      forcedDrawing = i; big = newBig(performance.now());
      return true;
    },
    showTopic(i) { // wipe the board now and write this topic
      if (REDUCED || SHEET) return false;
      forcedTopic = i; big = newBig(performance.now());
      return true;
    },
    playGame(i) { // put a board on with this game (replacing any board already playing)
      if (REDUCED || SHEET) return false;
      if (big) { big = null; nextBig = performance.now() + 30000; items = items.filter(it => !it.big); }
      items = items.filter(it => !it.chess);
      forcedGame = CHESS_GAMES[i];
      const it = makeItem(performance.now(), CHESS_GI);
      if (it) items.push(it);
      return !!it;
    },
  };

  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { resize(); if (REDUCED) frame(performance.now()); }, 150); });
  (document.fonts && document.fonts.load ? document.fonts.load(`24px Caveat`).catch(() => {}) : Promise.resolve()).then(start);
})();
