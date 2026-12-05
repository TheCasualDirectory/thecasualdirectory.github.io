/* "Fetch me:" — type anything. Calculator, unit converter, number facts, periodic table, planets, constants,
   shapes, colours, dice, dates, morse, Wikipedia, a dictionary, quotes, the chalkboard's equations and chess games. */
(() => {
  'use strict';
  const box = document.getElementById('fetch'), input = document.getElementById('fetchIn'), btn = document.getElementById('fetchBtn');
  const list = document.getElementById('fetchList'), out = document.getElementById('fetchOut');
  if (!box) return;
  const B = window.BOARD || {}, QUOTES = B.quotes || [], D = window.FETCH_DATA || { EL: [], CONSTANTS: [], PLANETS: [], SHAPES: [], GREEK: [], MORSE: {} };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const fmt = (x, d = 10) => {
    if (!isFinite(x)) return String(x);
    if (x !== 0 && (Math.abs(x) >= 1e15 || Math.abs(x) < 1e-6)) return x.toExponential(6).replace(/\.?0+e/, 'e');
    return (+x.toPrecision(d)).toLocaleString('en-US', { maximumFractionDigits: 10 });
  };
  const rows = pairs => '<table class="kv">' + pairs.filter(p => p[1] !== '' && p[1] != null).map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('') + '</table>';
  let reqId = 0; // every new answer bumps this, so a slow lookup can't overwrite a newer one
  const paint = html => { out.innerHTML = html; out.scrollTop = 0; };
  const show = html => { reqId++; paint(html); };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const rand = n => { const u = new Uint32Array(1); crypto.getRandomValues(u); return u[0] % n; };

  // ---------- calculator: a small safe parser (no eval) ----------
  const FUNCS = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, cbrt: Math.cbrt,
    abs: Math.abs, ln: Math.log, log: Math.log10, log2: Math.log2, exp: Math.exp, floor: Math.floor, ceil: Math.ceil, round: Math.round,
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh, fact: n => { n = Math.round(n); if (n < 0 || n > 170) return NaN; let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; } };
  const CONSTS = { pi: Math.PI, 'π': Math.PI, e: Math.E, phi: (1 + Math.sqrt(5)) / 2, 'φ': (1 + Math.sqrt(5)) / 2, tau: 2 * Math.PI, 'τ': 2 * Math.PI };
  function calc(src) {
    const norm = src.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/\*\*/g, '^')
      .replace(/mod/gi, '%').replace(/deg(?:rees?)?/gi, '°').replace(/\s+/g, '');
    const toks = norm.match(/\d*\.?\d+(?:e[+-]?\d+)?|log2|[a-zπφτ]+|[-+*/^%()!,°]/gi);
    if (!toks || toks.join('') !== norm) return null;
    let i = 0;
    const peek = () => toks[i], take = () => toks[i++];
    function expr() { let v = term(); while (peek() === '+' || peek() === '-') v = take() === '+' ? v + term() : v - term(); return v; }
    function term() {
      let v = unary();
      for (;;) {
        const t = peek();
        if (t === '*' || t === '/' || t === '%') { take(); const r = unary(); v = t === '*' ? v * r : t === '/' ? v / r : ((v % r) + r) % r; }
        else if (t === '(' || (t && /^[a-zπφτ\d.]/i.test(t))) v *= unary(); // implicit multiply: 2pi, 3(4)
        else return v;
      }
    }
    function unary() { if (peek() === '-') { take(); return -unary(); } if (peek() === '+') { take(); return unary(); } return pow(); }
    function pow() { const b = post(); if (peek() === '^') { take(); return b ** unary(); } return b; }
    function post() { let v = atom(); for (;;) { if (peek() === '!') { take(); v = FUNCS.fact(v); } else if (peek() === '°') { take(); v *= Math.PI / 180; } else return v; } }
    function atom() {
      const t = take();
      if (t === undefined) throw 0;
      if (t === '(') { const v = expr(); if (take() !== ')') throw 0; return v; }
      if (/^\d|^\./.test(t)) return parseFloat(t);
      const k = t.toLowerCase();
      if (k in CONSTS) return CONSTS[k];
      if (k in FUNCS) {
        if (peek() === '(') { take(); const v = expr(); if (take() !== ')') throw 0; return FUNCS[k](v); }
        return FUNCS[k](pow());
      }
      throw 0;
    }
    try { const v = expr(); return i === toks.length && typeof v === 'number' && !isNaN(v) ? v : null; } catch { return null; }
  }

  // ---------- unit conversion ----------
  const U = {};
  const unit = (dim, f, ...names) => names.forEach(n => U[n] = { dim, f });
  unit('length', 1e-3, 'mm', 'millimeter', 'millimeters', 'millimetre', 'millimetres'); unit('length', 1e-2, 'cm', 'centimeter', 'centimeters', 'centimetre', 'centimetres');
  unit('length', 1, 'm', 'meter', 'meters', 'metre', 'metres'); unit('length', 1000, 'km', 'kilometer', 'kilometers', 'kilometre', 'kilometres');
  unit('length', 0.0254, 'in', 'inch', 'inches', '"'); unit('length', 0.3048, 'ft', 'foot', 'feet', "'"); unit('length', 0.9144, 'yd', 'yard', 'yards');
  unit('length', 1609.344, 'mi', 'mile', 'miles'); unit('length', 1852, 'nmi', 'nautical mile', 'nautical miles'); unit('length', 9.4607304725808e15, 'ly', 'light year', 'light years', 'light-year', 'light-years');
  unit('length', 1.495978707e11, 'au'); unit('length', 1e-6, 'µm', 'um', 'micrometer', 'micron'); unit('length', 1e-9, 'nm', 'nanometer', 'nanometers');
  unit('mass', 1e-6, 'mg', 'milligram', 'milligrams'); unit('mass', 1e-3, 'g', 'gram', 'grams'); unit('mass', 1, 'kg', 'kilogram', 'kilograms', 'kilo', 'kilos');
  unit('mass', 1000, 't', 'tonne', 'tonnes', 'metric ton'); unit('mass', 0.028349523125, 'oz', 'ounce', 'ounces'); unit('mass', 0.45359237, 'lb', 'lbs', 'pound', 'pounds');
  unit('mass', 6.35029318, 'st', 'stone', 'stones'); unit('mass', 907.18474, 'ton', 'tons', 'short ton');
  unit('volume', 1e-3, 'ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres'); unit('volume', 1, 'l', 'liter', 'liters', 'litre', 'litres');
  unit('volume', 3.785411784, 'gal', 'gallon', 'gallons'); unit('volume', 0.946352946, 'qt', 'quart', 'quarts'); unit('volume', 0.473176473, 'pt', 'pint', 'pints');
  unit('volume', 0.2365882365, 'cup', 'cups'); unit('volume', 0.0295735295625, 'floz', 'fl oz', 'fluid ounce', 'fluid ounces');
  unit('volume', 0.01478676478125, 'tbsp', 'tablespoon', 'tablespoons'); unit('volume', 0.00492892159375, 'tsp', 'teaspoon', 'teaspoons'); unit('volume', 1000, 'm3', 'm³', 'cubic meter', 'cubic meters');
  unit('time', 1e-3, 'ms', 'millisecond', 'milliseconds'); unit('time', 1, 's', 'sec', 'secs', 'second', 'seconds'); unit('time', 60, 'min', 'mins', 'minute', 'minutes');
  unit('time', 3600, 'h', 'hr', 'hrs', 'hour', 'hours'); unit('time', 86400, 'd', 'day', 'days'); unit('time', 604800, 'wk', 'week', 'weeks');
  unit('time', 2629800, 'month', 'months'); unit('time', 31557600, 'yr', 'year', 'years'); unit('time', 315576000, 'decade', 'decades'); unit('time', 3155760000, 'century', 'centuries');
  unit('speed', 1, 'm/s', 'mps'); unit('speed', 1 / 3.6, 'km/h', 'kmh', 'kph'); unit('speed', 0.44704, 'mph'); unit('speed', 1852 / 3600, 'knot', 'knots', 'kn'); unit('speed', 0.3048, 'ft/s', 'fps');
  unit('speed', 343, 'mach'); unit('speed', 299792458, 'c', 'speed of light');
  unit('data', 0.125, 'bit', 'bits'); unit('data', 1, 'b', 'byte', 'bytes'); unit('data', 1e3, 'kb', 'kilobyte', 'kilobytes'); unit('data', 1e6, 'mb', 'megabyte', 'megabytes');
  unit('data', 1e9, 'gb', 'gigabyte', 'gigabytes'); unit('data', 1e12, 'tb', 'terabyte', 'terabytes'); unit('data', 1024, 'kib'); unit('data', 1048576, 'mib'); unit('data', 1073741824, 'gib'); unit('data', 1099511627776, 'tib');
  unit('area', 1, 'm2', 'm²', 'sqm', 'square meter', 'square meters'); unit('area', 1e6, 'km2', 'km²', 'sqkm', 'square kilometer', 'square kilometers');
  unit('area', 0.09290304, 'ft2', 'ft²', 'sqft', 'square foot', 'square feet'); unit('area', 4046.8564224, 'acre', 'acres'); unit('area', 1e4, 'ha', 'hectare', 'hectares');
  unit('area', 2589988.110336, 'mi2', 'mi²', 'sqmi', 'square mile', 'square miles');
  unit('energy', 1, 'j', 'joule', 'joules'); unit('energy', 1000, 'kj', 'kilojoule', 'kilojoules'); unit('energy', 4.184, 'cal', 'calorie', 'calories');
  unit('energy', 4184, 'kcal', 'kilocalorie', 'kilocalories'); unit('energy', 3.6e6, 'kwh', 'kilowatt hour', 'kilowatt hours'); unit('energy', 1.602176634e-19, 'ev', 'electronvolt', 'electronvolts');
  unit('angle', 1, 'rad', 'radian', 'radians'); unit('angle', Math.PI / 180, 'deg', 'degree', 'degrees', '°'); unit('angle', 2 * Math.PI, 'turn', 'turns', 'rev', 'revolutions');
  const TEMPS = { c: 'c', '°c': 'c', celsius: 'c', f: 'f', '°f': 'f', fahrenheit: 'f', k: 'k', kelvin: 'k' };
  const toK = { c: v => v + 273.15, f: v => (v - 32) * 5 / 9 + 273.15, k: v => v }, fromK = { c: v => v - 273.15, f: v => (v - 273.15) * 9 / 5 + 32, k: v => v };
  const TNAME = { c: '°C', f: '°F', k: 'K' };
  function convert(q) {
    const m = q.match(/^(-?[\d.,]+(?:e-?\d+)?)?\s*([^\d\s].*?)\s+(?:to|in|into|as|->|→|=)\s+(.+)$/i);
    if (!m) return null;
    const v = m[1] ? parseFloat(m[1].replace(/,/g, '')) : 1, a = m[2].trim().toLowerCase(), b = m[3].trim().toLowerCase();
    if (isNaN(v)) return null;
    if (TEMPS[a] && TEMPS[b]) { const r = fromK[TEMPS[b]](toK[TEMPS[a]](v)); return { text: `${fmt(v)} ${TNAME[TEMPS[a]]} = ${fmt(r, 8)} ${TNAME[TEMPS[b]]}`, dim: 'temperature', a: TNAME[TEMPS[a]], b: TNAME[TEMPS[b]], v, r }; }
    if (U[a] && U[b] && U[a].dim === U[b].dim) { const r = v * U[a].f / U[b].f; return { text: `${fmt(v)} ${m[2].trim()} = ${fmt(r, 8)} ${m[3].trim()}`, dim: U[a].dim, a: m[2].trim(), b: m[3].trim(), v, r }; }
    return null;
  }
  function showConvert(c) {
    const others = c.dim === 'temperature' ? ['°C', '°F', 'K'].filter(n => n !== c.a).map(n => [n, fmt(fromK[TEMPS[n.toLowerCase()]](toK[TEMPS[c.a.toLowerCase()]](c.v)), 8)]) : [];
    const base = c.dim === 'temperature' ? null : U[c.a.toLowerCase()];
    const common = { length: ['mm', 'cm', 'm', 'km', 'in', 'ft', 'yd', 'mi'], mass: ['g', 'kg', 'oz', 'lb', 'st', 't'], volume: ['ml', 'l', 'tsp', 'tbsp', 'cup', 'pt', 'qt', 'gal'],
      time: ['s', 'min', 'h', 'day', 'week', 'year'], speed: ['m/s', 'km/h', 'mph', 'knot', 'mach'], data: ['bit', 'byte', 'kb', 'mb', 'gb', 'tb'], area: ['m2', 'ft2', 'acre', 'ha', 'km2', 'mi2'],
      energy: ['j', 'kj', 'cal', 'kcal', 'kwh', 'ev'], angle: ['rad', 'deg', 'turn'] }[c.dim] || [];
    const tbl = base ? common.map(n => [n, fmt(c.v * base.f / U[n].f, 8)]) : others;
    show(`<h3>Convert · ${esc(c.dim)}</h3><div class="big">${esc(c.text)}</div>` + (tbl.length ? `<p class="muted" style="margin:8px 0 2px">${esc(fmt(c.v))} ${esc(c.a)} is also</p>` + rows(tbl) : ''));
  }

  // ---------- numbers ----------
  const roman = n => { if (n < 1 || n > 3999) return ''; let r = ''; for (const [v, s] of [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (n >= v) { r += s; n -= v; } return r; };
  const fromRoman = s => { const v = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let t = 0; for (let i = 0; i < s.length; i++) { const a = v[s[i]], b = v[s[i + 1]] || 0; t += a < b ? -a : a; } return roman(t) === s ? t : null; };
  function factor(n) { const f = []; for (let p = 2; p * p <= n; p += p === 2 ? 1 : 2) while (n % p === 0) { f.push(p); n /= p; } if (n > 1) f.push(n); return f; }
  const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = n => String(n).split('').map(d => SUP[d]).join('');
  function numberFacts(n) {
    const big = BigInt(n), facts = [];
    facts.push(['Binary', big.toString(2)], ['Hex', '0x' + big.toString(16).toUpperCase()], ['Octal', '0o' + big.toString(8)]);
    if (n <= 3999 && n >= 1) facts.push(['Roman', roman(n)]);
    if (n >= 2 && n <= 1e13) {
      const f = factor(n), groups = {}; f.forEach(p => groups[p] = (groups[p] || 0) + 1);
      facts.push(['Prime?', f.length === 1 ? 'yes, prime' : 'no']);
      if (f.length > 1) facts.push(['Prime factors', Object.entries(groups).map(([p, k]) => p + (k > 1 ? sup(k) : '')).join(' × ')]);
      if (n <= 1e9) { let d = 0, s = 0; for (let i = 1; i * i <= n; i++) if (n % i === 0) { d += i * i === n ? 1 : 2; s += i + (i * i === n ? 0 : n / i); } facts.push(['Divisors', `${d} of them, summing to ${fmt(s)}`]); if (s - n === n) facts.push(['Perfect number', 'yes — its proper divisors add to itself']); }
    }
    const r = Math.round(Math.sqrt(n)); if (r * r === n) facts.push(['Perfect square', `${r}²`]);
    const c = Math.round(Math.cbrt(n)); if (c * c * c === n) facts.push(['Perfect cube', `${c}³`]);
    let a = 0, b = 1; while (b < n) [a, b] = [b, a + b]; if (b === n || n === 0) facts.push(['Fibonacci', 'yes, it is a Fibonacci number']);
    const t = (Math.sqrt(8 * n + 1) - 1) / 2; if (Number.isInteger(t)) facts.push(['Triangular', `1 + 2 + … + ${t}`]);
    if (n > 0 && (n & (n - 1)) === 0 && n < 2 ** 31) facts.push(['Power of 2', `2${sup(Math.log2(n))}`]);
    if (n >= 1 && n < 1e7) { let k = 0, x = n; while (x !== 1) { x = x % 2 ? 3 * x + 1 : x / 2; k++; } facts.push(['Collatz steps', k]); }
    facts.push(['Digit sum', String(n).split('').reduce((s, d) => s + +d, 0)], ['Square', fmt(n * n)], ['Square root', fmt(Math.sqrt(n), 10)]);
    if (n <= 170) facts.push([`${n}!`, fmt(FUNCS.fact(n))]);
    if (String(n) === String(n).split('').reverse().join('') && n > 9) facts.push(['Palindrome', 'reads the same backwards']);
    if (n >= 1000 && n <= 2100) facts.push(['As a year', `${n % 4 === 0 && (n % 100 !== 0 || n % 400 === 0) ? 'leap year' : 'not a leap year'}; 1 Jan was a ${new Date(n, 0, 1).toLocaleDateString('en-US', { weekday: 'long' })}`]);
    show(`<h3>The number ${esc(fmt(n))}</h3>` + rows(facts));
  }

  // ---------- things ----------
  function showElement(e) {
    const nb = D.EL[e.z - 2], na = D.EL[e.z];
    show(`<div class="el"><div class="el-tile"><span>${e.z}</span><b>${esc(e.sym)}</b><span>${esc(e.mass)}</span></div><div><h3>${esc(e.name)}</h3><span class="muted">${esc(e.kind)}</span></div></div>` +
      rows([['Atomic number', e.z], ['Symbol', e.sym], ['Atomic mass', e.mass.replace(/[[\]]/g, '') + ' u' + (e.mass[0] === '[' ? ' (most stable isotope)' : '')], ['Period', e.period], ['Group', e.group],
        ['Protons / electrons', e.z], ['Before it', nb ? `${nb.name} (${nb.sym})` : '—'], ['After it', na ? `${na.name} (${na.sym})` : '—']]));
  }
  function showPlanet(p) {
    const [name, dia, dist, day, year, moons, g] = p;
    show(`<h3>${esc(name)}</h3>` + rows([['Diameter', `${fmt(dia)} km (${fmt(dia / 12742, 3)}× Earth)`], ['Distance from Sun', `${fmt(dist)} million km (${fmt(dist / 149.6, 3)} au)`],
      ['Light from the Sun takes', `${fmt(dist * 1e9 / 299792458 / 60, 3)} minutes`], ['Day', day], ['Year', year], ['Moons', moons], ['Surface gravity', `${g} m/s² (${fmt(g / 9.81, 2)} g)`],
      ['You would weigh', `${fmt(g / 9.81 * 100, 3)}% of your Earth weight`]]));
  }
  function showConstant(c) { show(`<h3>${esc(c[0])}</h3><div class="big">${esc(c[1])} = ${esc(c[2])}</div>${c[3] ? `<p class="muted" style="margin:6px 0 0">${esc(c[3])}</p>` : ''}`); }
  function showShape(s) { show(`<h3>${esc(s[0])}</h3><div class="big">${esc(s[1])}</div>${s[2] ? `<div class="big" style="margin-top:4px">${esc(s[2])}</div>` : ''}`); }
  function showGreek() { show('<h3>Greek alphabet</h3>' + rows(D.GREEK.map(([U, l, n]) => [`${U} ${l}`, n]))); }

  const NAMED_COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'brown', 'black', 'white', 'gray', 'grey', 'cyan', 'magenta', 'teal', 'navy', 'maroon', 'olive', 'lime', 'gold', 'silver', 'indigo', 'violet', 'coral', 'salmon', 'turquoise', 'crimson', 'lavender', 'beige', 'tan', 'khaki', 'orchid', 'plum', 'tomato', 'chocolate', 'skyblue', 'aqua', 'fuchsia'];
  function parseColor(q) {
    const t = q.trim().toLowerCase();
    if (!/^#[0-9a-f]{3}([0-9a-f]{3})?$/.test(t) && !/^rgb\(/.test(t) && !/^hsl\(/.test(t) && !NAMED_COLORS.includes(t)) return null;
    const c = document.createElement('canvas').getContext('2d'); c.fillStyle = '#000'; c.fillStyle = t; c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data; return { r, g, b, name: q.trim() };
  }
  function showColor({ r, g, b, name }) {
    const hex = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    const mx = Math.max(r, g, b) / 255, mn = Math.min(r, g, b) / 255, l = (mx + mn) / 2, d = mx - mn, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    let h = 0; if (d) { const R = r / 255, G = g / 255, Bv = b / 255; h = mx === R ? ((G - Bv) / d) % 6 : mx === G ? (Bv - R) / d + 2 : (R - G) / d + 4; h = Math.round(h * 60 + 360) % 360; }
    const lum = [r, g, b].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), Y = 0.2126 * lum[0] + 0.7152 * lum[1] + 0.0722 * lum[2];
    const comp = '#' + [255 - r, 255 - g, 255 - b].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
    show(`<h3>Colour ${esc(name)}</h3><div class="swatch" style="background:${hex}"></div>` + rows([['Hex', hex], ['RGB', `rgb(${r}, ${g}, ${b})`], ['HSL', `hsl(${h}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`],
      ['Complement', comp], ['Contrast vs white', fmt((1.05) / (Y + 0.05), 3) + ' : 1'], ['Contrast vs black', fmt((Y + 0.05) / 0.05, 3) + ' : 1']]));
  }
  function showDice(n, s, plus) {
    const r = Array.from({ length: n }, () => rand(s) + 1), tot = r.reduce((a, b) => a + b, 0) + plus;
    show(`<h3>Roll ${n}d${s}${plus ? (plus > 0 ? '+' : '') + plus : ''}</h3><div class="big">${tot}</div><p class="muted" style="margin:6px 0 0">${r.join(' + ')}${plus ? ` ${plus > 0 ? '+' : '−'} ${Math.abs(plus)}` : ''} · average would be ${fmt(n * (s + 1) / 2 + plus)}</p>`);
  }
  function showDate(d, label) {
    const now = new Date(), day = 864e5, diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / day);
    const start = new Date(d.getFullYear(), 0, 1), doy = Math.round((d - start) / day) + 1, y = d.getFullYear(), leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    show(`<h3>${esc(label)}</h3><div class="big">${esc(d.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}</div>` +
      rows([['From today', diff === 0 ? 'today' : diff > 0 ? `in ${fmt(diff)} days (${fmt(diff / 7, 3)} weeks)` : `${fmt(-diff)} days ago (${fmt(-diff / 365.2425, 3)} years)`],
        ['Day of the year', `${doy} of ${leap ? 366 : 365}`], ['Week', 'ISO week ' + isoWeek(d)], ['Moon', moonPhase(d).name]]));
  }
  const isoWeek = d => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
  function moonPhase(d) {
    const syn = 29.530588853, age = (((d - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % syn + syn) % syn, f = age / syn;
    const names = ['New moon 🌑', 'Waxing crescent 🌒', 'First quarter 🌓', 'Waxing gibbous 🌔', 'Full moon 🌕', 'Waning gibbous 🌖', 'Last quarter 🌗', 'Waning crescent 🌘'];
    return { age, lit: (1 - Math.cos(2 * Math.PI * f)) / 2, name: names[Math.floor(f * 8 + 0.5) % 8] };
  }
  function showMoon() {
    const m = moonPhase(new Date()), next = (k) => { const t = ((k * 29.530588853 - m.age) % 29.530588853 + 29.530588853) % 29.530588853; return new Date(Date.now() + t * 864e5).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
    show(`<h3>The Moon tonight</h3><div class="big">${esc(m.name)}</div>` + rows([['Lit', Math.round(m.lit * 100) + '%'], ['Age', fmt(m.age, 3) + ' days into the cycle'], ['Next full moon', next(0.5)], ['Next new moon', next(1)]]));
  }
  function showTime() {
    const n = new Date(), zones = [['Your time', undefined], ['UTC', 'UTC'], ['New York', 'America/New_York'], ['Los Angeles', 'America/Los_Angeles'], ['London', 'Europe/London'], ['Paris', 'Europe/Paris'], ['Dubai', 'Asia/Dubai'], ['Mumbai', 'Asia/Kolkata'], ['Tokyo', 'Asia/Tokyo'], ['Sydney', 'Australia/Sydney']];
    show(`<h3>${esc(n.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</h3>` + rows(zones.map(([k, z]) => [k, n.toLocaleTimeString('en-US', { timeZone: z, hour: 'numeric', minute: '2-digit' })])) +
      `<p class="muted" style="margin:6px 0 0">Unix time ${Math.floor(n / 1000)}</p>`);
  }
  function showCountdown(name, m, d) {
    const n = new Date(); let t = new Date(n.getFullYear(), m, d); if (t < new Date(n.getFullYear(), n.getMonth(), n.getDate())) t = new Date(n.getFullYear() + 1, m, d);
    const days = Math.round((t - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 864e5);
    show(`<h3>${esc(name)}</h3><div class="big">${days === 0 ? 'Today!' : days + (days === 1 ? ' day' : ' days')}</div><p class="muted" style="margin:6px 0 0">${esc(t.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</p>`);
  }
  function morse(text) {
    const inv = Object.fromEntries(Object.entries(D.MORSE).map(([k, v]) => [v, k]));
    if (/^[.\-\s/]+$/.test(text)) return { dir: 'Morse → text', out: text.trim().split(/\s*\/\s*|\s{2,}/).map(w => w.split(/\s+/).map(c => inv[c] || '?').join('')).join(' ').toUpperCase() };
    return { dir: 'Text → Morse', out: text.toLowerCase().split(/\s+/).map(w => [...w].map(c => D.MORSE[c] || '').filter(Boolean).join(' ')).join(' / ') };
  }
  function password(len = 20) {
    const cs = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_=+?';
    const pw = Array.from({ length: len }, () => cs[rand(cs.length)]).join('');
    show(`<h3>A fresh password</h3><div class="big mono-sel">${esc(pw)}</div><p class="muted" style="margin:6px 0 0">${len} characters from your browser's secure random generator. It never leaves this page.</p>`);
  }
  function sequence(name, arr, note) { show(`<h3>${esc(name)}</h3><div class="moves">${esc(arr.join(', '))}, …</div>${note ? `<p class="muted" style="margin:6px 0 0">${esc(note)}</p>` : ''}`); }

  // ---------- online: Wikipedia and a dictionary (free, no key) ----------
  async function wiki(q) {
    show(`<span class="muted">Fetching “${esc(q)}” from Wikipedia…</span>`); const id = reqId;
    try {
      let r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(q.replace(/ /g, '_')) + '?redirect=true');
      if (!r.ok) {
        const s = await (await fetch('https://en.wikipedia.org/w/api.php?action=opensearch&limit=1&namespace=0&format=json&origin=*&search=' + encodeURIComponent(q))).json();
        if (!s[1] || !s[1][0]) throw new Error('none');
        r = await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(s[1][0].replace(/ /g, '_')) + '?redirect=true');
      }
      const j = await r.json(); if (id !== reqId) return;
      if (!j.extract) throw new Error('none');
      const img = j.thumbnail && j.thumbnail.source ? `<img class="wiki-img" src="${esc(j.thumbnail.source)}" alt="">` : '';
      paint(`${img}<h3>${esc(j.title)}</h3>${j.description ? `<div class="muted" style="margin:-2px 0 6px">${esc(j.description)}</div>` : ''}<p style="margin:0 0 6px">${esc(j.extract)}</p>` +
        `<a href="${esc(j.content_urls && j.content_urls.desktop ? j.content_urls.desktop.page : 'https://en.wikipedia.org/wiki/' + encodeURIComponent(j.title))}" target="_blank" rel="noopener">Read on Wikipedia ↗</a>`);
    } catch { if (id === reqId) paint(`<span class="muted">Wikipedia has nothing for “${esc(q)}” (or you're offline).</span>`); }
  }
  async function define(w) {
    show(`<span class="muted">Looking up “${esc(w)}”…</span>`); const id = reqId;
    try {
      const r = await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w.toLowerCase())); if (!r.ok) throw 0;
      const j = await r.json(); if (id !== reqId) return;
      const e = j[0], ph = e.phonetic || (e.phonetics.find(p => p.text) || {}).text || '';
      let html = `<h3>${esc(e.word)} <span class="muted" style="font-weight:400">${esc(ph)}</span></h3>`;
      for (const m of e.meanings.slice(0, 4)) {
        html += `<div class="pos">${esc(m.partOfSpeech)}</div><ol>` + m.definitions.slice(0, 3).map(d => `<li>${esc(d.definition)}${d.example ? `<br><span class="muted">“${esc(d.example)}”</span>` : ''}</li>`).join('') + '</ol>';
        if (m.synonyms && m.synonyms.length) html += `<p class="muted" style="margin:2px 0 6px">similar: ${esc(m.synonyms.slice(0, 6).join(', '))}</p>`;
      }
      paint(html);
    } catch { if (id === reqId) paint(`<span class="muted">No dictionary entry for “${esc(w)}”. Try Wikipedia instead.</span>`); }
  }

  // ---------- quotes, board ----------
  function randomQuote() { const [q, who] = pick(QUOTES); show(`<blockquote>“${esc(q)}”</blockquote><div class="who">— ${esc(who)}</div>`); }
  function searchQuotes(word) {
    const w = word.toLowerCase(), hits = QUOTES.filter(([q, who]) => (q + ' ' + who).toLowerCase().includes(w)).slice(0, 12);
    show(hits.length ? `<h3>Quotes with “${esc(word)}”</h3>` + hits.map(([q, who]) => `<blockquote>“${esc(q)}” <span class="who">— ${esc(who)}</span></blockquote>`).join('')
      : `<span class="muted">No quotes with “${esc(word)}”.</span>`);
  }
  function showTopic(i) {
    const t = B.topics[i], drawn = B.showTopic && B.showTopic(i);
    show(`<h3>${esc(t[0][0])}</h3><ol>` + t.map(lines => `<li><b>${esc(lines[0])}</b><br><span class="muted">${esc(lines[1] || '')}</span></li>`).join('') + '</ol>' +
      (drawn ? '<p class="muted" style="margin:8px 0 0">Erasing the board and drawing it now…</p>' : ''));
  }
  function showGame(i) {
    const g = B.games[i], played = B.playGame && B.playGame(i);
    let moves = ''; for (let k = 0; k < g.san.length; k += 2) moves += `${k / 2 + 1}. ${g.san[k]} ${g.san[k + 1] || ''} `;
    show(`<h3>${esc(g.name)}</h3><div class="moves">${esc(moves.trim())} ${esc(g.result)}</div>` + (played ? '<p class="muted" style="margin:8px 0 0">Playing it on the board behind the page…</p>' : ''));
  }

  // ---------- the catalog you can browse ----------
  const options = [];
  const add = (kind, label, run, extra = '') => options.push({ kind, label, run, key: (kind + ' ' + label + ' ' + extra).toLowerCase() });
  add('Quote', 'A random quote', randomQuote, 'quotes saying');
  add('Tool', 'Time around the world', showTime, 'clock now date today timezone');
  add('Tool', 'The Moon tonight', showMoon, 'lunar phase full');
  add('Tool', 'Flip a coin', () => show(`<h3>Coin flip</h3><div class="big">${rand(2) ? 'Heads' : 'Tails'}</div>`), 'heads tails random');
  add('Tool', 'Roll a die (d6)', () => showDice(1, 6, 0), 'dice random');
  add('Tool', 'Roll a d20', () => showDice(1, 20, 0), 'dice random');
  add('Tool', 'Random number 1–100', () => show(`<h3>Random number</h3><div class="big">${rand(100) + 1}</div><p class="muted" style="margin:6px 0 0">Type “random 1 to 6” for any range.</p>`), 'pick');
  add('Tool', 'Random colour', () => showColor({ r: rand(256), g: rand(256), b: rand(256), name: 'at random' }), 'color');
  add('Tool', 'Strong password', () => password(), 'generate secure');
  add('Tool', 'Random element', () => showElement(pick(D.EL)), 'chemistry');
  add('Tool', 'Random planet', () => showPlanet(pick(D.PLANETS)), 'space');
  add('Countdown', 'New Year', () => showCountdown('Days until New Year', 0, 1), 'holiday');
  add('Countdown', 'Christmas', () => showCountdown('Days until Christmas', 11, 25), 'holiday xmas');
  add('Countdown', 'Halloween', () => showCountdown('Days until Halloween', 9, 31), 'holiday');
  add('Countdown', 'Valentine’s Day', () => showCountdown('Days until Valentine’s Day', 1, 14), 'holiday');
  add('Countdown', 'Pi Day', () => showCountdown('Days until Pi Day (3/14)', 2, 14), 'holiday');
  add('Countdown', 'Summer solstice', () => showCountdown('Days until the June solstice', 5, 21), 'longest day');
  add('Countdown', 'Winter solstice', () => showCountdown('Days until the December solstice', 11, 21), 'shortest day');
  (B.topics || []).forEach((t, i) => add('Equation', t[0][0], () => showTopic(i), 'board math draw ' + t.map(l => l[0]).join(' ')));
  (B.games || []).forEach((g, i) => add('Chess', g.name, () => showGame(i), 'game board play'));
  (B.drawings || []).forEach((d, i) => add('Drawing', d[0], () => { const ok = B.showDrawing && B.showDrawing(i); show(`<h3>${esc(d[0])}</h3>` + d.slice(1).map(l => `<p style="margin:0 0 4px">${esc(l)}</p>`).join('') + (ok ? '<p class="muted" style="margin:8px 0 0">Erasing the board and drawing it across the whole thing…</p>' : '')); }, 'draw picture full board map world planets'));
  D.EL.forEach(e => add('Element', `${e.name} (${e.sym})`, () => showElement(e), `${e.z} ${e.kind} chemistry periodic`));
  D.PLANETS.forEach(p => add('Planet', p[0], () => showPlanet(p), 'space solar system'));
  D.CONSTANTS.forEach(c => add('Constant', `${c[0]} (${c[1]})`, () => showConstant(c), 'physics math'));
  D.SHAPES.forEach(s => add('Shape', s[0], () => showShape(s), 'area volume perimeter geometry formula'));
  add('Reference', 'Greek alphabet', showGreek, 'letters alpha beta');
  add('Sequence', 'Prime numbers', () => { const p = []; for (let n = 2; p.length < 40; n++) if (factor(n).length === 1) p.push(n); sequence('The first 40 primes', p, 'Type any number to test whether it is prime.'); }, 'math');
  add('Sequence', 'Fibonacci numbers', () => { const f = [0, 1]; while (f.length < 30) f.push(f.at(-1) + f.at(-2)); sequence('Fibonacci', f, 'Each is the sum of the two before. Ratios tend to φ.'); }, 'math golden');
  add('Sequence', 'Powers of 2', () => sequence('Powers of 2', Array.from({ length: 33 }, (_, k) => fmt(2 ** k)), ''), 'math binary');
  add('Sequence', 'Triangular numbers', () => sequence('Triangular numbers', Array.from({ length: 30 }, (_, k) => (k + 1) * (k + 2) / 2), '1 + 2 + … + n = n(n + 1)/2'), 'math gauss');
  add('Sequence', 'Square numbers', () => sequence('Square numbers', Array.from({ length: 30 }, (_, k) => (k + 1) ** 2), ''), 'math');
  add('Sequence', 'Digits of π', () => sequence('π to 100 places', ['3.1415926535 8979323846 2643383279 5028841971 6939937510 5820974944 5923078164 0628620899 8628034825 3421170679'], ''), 'pi math');
  add('Help', 'What can I type?', () => show('<h3>Type anything</h3>' + rows([['Maths', '2^10 / 3, sqrt(2), 5!, sin(pi/6)'], ['Convert', '5 km to miles, 72 f to c, 2 cups in ml'], ['Numbers', '1729, 2026, XLII'],
    ['Dice', '3d6, 2d20+5'], ['Random', 'random 1 to 50'], ['Dates', '2027-07-04'], ['Colours', '#c9a45c, teal'], ['Morse', 'morse hello'], ['Words', 'define serendipity'], ['Anything else', 'it searches Wikipedia']])), 'examples');
  document.querySelectorAll('a.card').forEach(a => {
    const name = a.querySelector('.name').firstChild.textContent.trim(), desc = a.querySelector('.desc').textContent;
    add('Project', name, () => show(`<h3>${esc(name)}</h3><p style="margin:0 0 6px">${esc(desc)}</p><a href="${esc(a.href)}" target="_blank" rel="noopener">Open ${esc(a.href.replace(/^https?:\/\//, '').replace(/\/$/, ''))} ↗</a>`), desc);
  });

  // ---------- what the typed text could mean (shown above catalog matches) ----------
  function smart(raw) {
    const q = raw.trim(), lo = q.toLowerCase(), s = [];
    if (!q) return s;
    const cv = convert(q); if (cv) s.push({ kind: 'Convert', label: cv.text, run: () => showConvert(cv) });
    let m;
    if ((m = lo.match(/^(?:roll\s+(?:an?\s+)?)?(\d*)d(\d+)\s*([+-]\s*\d+)?$/))) { const n = Math.min(100, +m[1] || 1), sd = +m[2], p = m[3] ? +m[3].replace(/\s/g, '') : 0; if (sd >= 2) s.push({ kind: 'Dice', label: `Roll ${n}d${sd}${m[3] ? m[3].replace(/\s/g, '') : ''}`, run: () => showDice(n, sd, p) }); }
    if ((m = lo.match(/^(-?\d+(?:\.\d+)?)\s*%\s*of\s+(-?\d+(?:\.\d+)?)$/))) { const v = +m[1] / 100 * +m[2]; s.push({ kind: 'Calculate', label: `${q} = ${fmt(v, 12)}`, run: () => show(`<h3>Calculate</h3><div class="muted">${esc(q)}</div><div class="big">= ${esc(fmt(v, 15))}</div>`) }); }
    if ((m = lo.match(/^random\s+(-?\d+)\s*(?:to|-|–|\.\.)\s*(-?\d+)$/))) { const a = Math.min(+m[1], +m[2]), b = Math.max(+m[1], +m[2]); s.push({ kind: 'Random', label: `A number from ${a} to ${b}`, run: () => show(`<h3>Random ${a}–${b}</h3><div class="big">${a + rand(b - a + 1)}</div>`) }); }
    if ((m = q.match(/^morse\s+(.+)$/i)) || /^[.\-]+(\s+[.\-/]+)+$/.test(q)) { const r = morse(m ? m[1] : q); s.push({ kind: 'Morse', label: r.dir, run: () => show(`<h3>${esc(r.dir)}</h3><div class="big mono-sel">${esc(r.out)}</div>`) }); }
    if ((m = lo.match(/^(?:binary|bin|hex|roman|prime|factors?|factori[sz]e|is)\s+(\d{1,16})(?:\s+prime)?\??$/)) && +m[1] <= Number.MAX_SAFE_INTEGER) { const n = +m[1]; s.push({ kind: 'Number', label: `Facts about ${fmt(n)}`, run: () => numberFacts(n) }); }
    if ((m = q.match(/^(?:binary|bin)\s+(.+)$/i)) && !/^\d+$/.test(m[1])) { const t = m[1]; s.push({ kind: 'Binary', label: `“${t}” in binary`, run: () => show(`<h3>“${esc(t)}” in binary</h3><div class="moves">${esc([...new TextEncoder().encode(t)].map(b => b.toString(2).padStart(8, '0')).join(' '))}</div>`) }); }
    if ((m = q.match(/^(?:password|pw)\s*(\d+)?$/i))) { const len = Math.min(128, Math.max(6, +m[1] || 20)); s.push({ kind: 'Tool', label: `Password, ${len} characters`, run: () => password(len) }); }
    if (/^\d{1,16}$/.test(q.replace(/,/g, '')) && +q.replace(/,/g, '') <= Number.MAX_SAFE_INTEGER) { const n = +q.replace(/,/g, ''); s.push({ kind: 'Number', label: `Facts about ${fmt(n)}`, run: () => numberFacts(n) }); }
    if (/^[MDCLXVI]+$/.test(q)) { const n = fromRoman(q); if (n) s.push({ kind: 'Number', label: `${q} = ${n}`, run: () => numberFacts(n) }); }
    if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(q) || /^[a-z]+ \d{1,2},? \d{4}$/i.test(q) || /^\d{1,2}\/\d{1,2}\/\d{4}$/.test(q)) { const d = new Date(/^\d{4}-/.test(q) ? q.replace(/-/g, '/') : q); if (!isNaN(d)) s.push({ kind: 'Date', label: d.toDateString(), run: () => showDate(d, q) }); }
    const isDate = s.some(o => o.kind === 'Date');
    if (!cv && !isDate && /[\d)πφτ]/.test(q) && /[-+*/^%!×÷√(°]|\b(?:sqrt|sin|cos|tan|log|ln|abs|exp|fact|mod)\b/i.test(q)) { const v = calc(q.replace(/\s+/g, '')); if (v !== null) s.push({ kind: 'Calculate', label: `${q} = ${fmt(v, 12)}`, run: () => show(`<h3>Calculate</h3><div class="muted">${esc(q)}</div><div class="big">= ${esc(fmt(v, 15))}</div>`) }); }
    const col = parseColor(q); if (col) s.push({ kind: 'Colour', label: q, run: () => showColor(col) });
    if ((m = q.match(/^(?:define|definition of|meaning of|what does)\s+([a-z' -]+?)(?:\s+mean)?\??$/i))) { const w = m[1].trim(); s.push({ kind: 'Define', label: w, run: () => define(w) }); }
    return s;
  }
  function fallbacks(q) {
    const t = q.trim(), f = [];
    if (t.length < 2) return f;
    const plain = t.replace(/^(?:define|wiki|wikipedia|who is|who was|what is|what are|what was)\s+/i, '').replace(/\?$/, '');
    f.push({ kind: 'Wikipedia', label: plain, run: () => wiki(plain) });
    if (/^[a-z'-]+$/i.test(t)) f.push({ kind: 'Define', label: t, run: () => define(t) });
    f.push({ kind: 'Search', label: `Quotes with “${t}”`, run: () => searchQuotes(t) });
    return f;
  }

  // ---------- the dropdown ----------
  const LIMIT = 300;
  let shown = [], active = -1;
  function render(all) {
    const q = input.value.trim().toLowerCase();
    if (all || !q) shown = options.slice();
    else {
      const words = q.split(/\s+/), hits = options.filter(o => words.every(w => o.key.includes(w)));
      const score = o => { const l = o.label.toLowerCase(), nm = l.replace(/\s*\(.*\)$/, ''); return nm === q || l === q ? 3 : l.startsWith(q) ? 2 : (' ' + l).includes(' ' + q) ? 1 : 0; };
      hits.sort((a, b) => score(b) - score(a));
      shown = [...smart(input.value), ...hits, ...fallbacks(input.value)];
    }
    active = shown.length ? 0 : -1;
    let html = '', lastKind = '';
    shown.slice(0, LIMIT).forEach((o, i) => {
      if ((all || !q) && o.kind !== lastKind) html += `<li class="grp" role="presentation">${esc(o.kind === 'Tool' ? 'Tools' : o.kind + (/[sy]$/.test(o.kind) ? '' : 's'))}</li>`;
      lastKind = o.kind;
      html += `<li role="option" id="fo${i}" data-i="${i}" aria-selected="${i === active}"><span class="k">${esc(o.kind)}</span><span>${esc(o.label)}</span></li>`;
    });
    list.innerHTML = html;
    open(true);
  }
  const optEls = () => list.querySelectorAll('li[data-i]');
  function open(on) { list.hidden = !on; input.setAttribute('aria-expanded', on); if (!on) input.removeAttribute('aria-activedescendant'); }
  function mark(i) {
    active = i;
    optEls().forEach(li => li.setAttribute('aria-selected', +li.dataset.i === i));
    const li = document.getElementById('fo' + i); if (li) { li.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li.id); }
  }
  function choose(i) {
    const o = shown[i]; if (!o) return;
    open(false);
    if (['Equation', 'Drawing', 'Chess', 'Element', 'Planet', 'Constant', 'Shape', 'Project', 'Countdown', 'Sequence', 'Reference'].includes(o.kind)) input.value = o.label;
    o.run();
  }

  input.addEventListener('input', () => render(false));
  input.addEventListener('focus', () => render(!input.value));
  input.addEventListener('keydown', e => {
    const n = Math.min(shown.length, LIMIT);
    if (e.key === 'ArrowDown') { e.preventDefault(); if (list.hidden) render(true); else mark(Math.min(n - 1, active + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); mark(Math.max(0, active - 1)); }
    else if (e.key === 'PageDown') { e.preventDefault(); mark(Math.min(n - 1, active + 8)); }
    else if (e.key === 'PageUp') { e.preventDefault(); mark(Math.max(0, active - 8)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (!list.hidden && active >= 0) choose(active); else if (input.value.trim()) { render(false); choose(0); } }
    else if (e.key === 'Escape') open(false);
  });
  list.addEventListener('mousedown', e => { const li = e.target.closest('li[data-i]'); e.preventDefault(); if (li) choose(+li.dataset.i); });
  btn.addEventListener('click', () => { if (list.hidden) { render(true); input.focus(); } else open(false); });
  document.addEventListener('click', e => { if (!e.target.closest('.combo')) open(false); });
  input.placeholder = `anything: 5 km to mi, 1729, gold, Mars, 3d6… (${options.length}+ things)`;

  // clicking the module itself (not its controls or output) makes it taller or shorter
  box.addEventListener('click', e => { if (!e.target.closest('.combo, .fetch-out')) box.classList.toggle('tall'); });
})();
