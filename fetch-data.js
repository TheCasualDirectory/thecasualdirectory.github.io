/* Reference data for "Fetch me:" (all offline). */
window.FETCH_DATA = (() => {
  // symbol, name, standard atomic weight (rounded; [n] = mass number of the longest-lived isotope)
  const EL = `H Hydrogen 1.008|He Helium 4.0026|Li Lithium 6.94|Be Beryllium 9.0122|B Boron 10.81|C Carbon 12.011|N Nitrogen 14.007|O Oxygen 15.999|F Fluorine 18.998|Ne Neon 20.180|
Na Sodium 22.990|Mg Magnesium 24.305|Al Aluminium 26.982|Si Silicon 28.085|P Phosphorus 30.974|S Sulfur 32.06|Cl Chlorine 35.45|Ar Argon 39.95|K Potassium 39.098|Ca Calcium 40.078|
Sc Scandium 44.956|Ti Titanium 47.867|V Vanadium 50.942|Cr Chromium 51.996|Mn Manganese 54.938|Fe Iron 55.845|Co Cobalt 58.933|Ni Nickel 58.693|Cu Copper 63.546|Zn Zinc 65.38|
Ga Gallium 69.723|Ge Germanium 72.630|As Arsenic 74.922|Se Selenium 78.971|Br Bromine 79.904|Kr Krypton 83.798|Rb Rubidium 85.468|Sr Strontium 87.62|Y Yttrium 88.906|Zr Zirconium 91.224|
Nb Niobium 92.906|Mo Molybdenum 95.95|Tc Technetium [98]|Ru Ruthenium 101.07|Rh Rhodium 102.91|Pd Palladium 106.42|Ag Silver 107.87|Cd Cadmium 112.41|In Indium 114.82|Sn Tin 118.71|
Sb Antimony 121.76|Te Tellurium 127.60|I Iodine 126.90|Xe Xenon 131.29|Cs Caesium 132.91|Ba Barium 137.33|La Lanthanum 138.91|Ce Cerium 140.12|Pr Praseodymium 140.91|Nd Neodymium 144.24|
Pm Promethium [145]|Sm Samarium 150.36|Eu Europium 151.96|Gd Gadolinium 157.25|Tb Terbium 158.93|Dy Dysprosium 162.50|Ho Holmium 164.93|Er Erbium 167.26|Tm Thulium 168.93|Yb Ytterbium 173.05|
Lu Lutetium 174.97|Hf Hafnium 178.49|Ta Tantalum 180.95|W Tungsten 183.84|Re Rhenium 186.21|Os Osmium 190.23|Ir Iridium 192.22|Pt Platinum 195.08|Au Gold 196.97|Hg Mercury 200.59|
Tl Thallium 204.38|Pb Lead 207.2|Bi Bismuth 208.98|Po Polonium [209]|At Astatine [210]|Rn Radon [222]|Fr Francium [223]|Ra Radium [226]|Ac Actinium [227]|Th Thorium 232.04|
Pa Protactinium 231.04|U Uranium 238.03|Np Neptunium [237]|Pu Plutonium [244]|Am Americium [243]|Cm Curium [247]|Bk Berkelium [247]|Cf Californium [251]|Es Einsteinium [252]|Fm Fermium [257]|
Md Mendelevium [258]|No Nobelium [259]|Lr Lawrencium [266]|Rf Rutherfordium [267]|Db Dubnium [268]|Sg Seaborgium [269]|Bh Bohrium [270]|Hs Hassium [269]|Mt Meitnerium [278]|Ds Darmstadtium [281]|
Rg Roentgenium [282]|Cn Copernicium [285]|Nh Nihonium [286]|Fl Flerovium [289]|Mc Moscovium [290]|Lv Livermorium [293]|Ts Tennessine [294]|Og Oganesson [294]`
    .split('|').map((s, i) => { const [sym, name, mass] = s.trim().split(' '); return { z: i + 1, sym, name, mass }; });

  // period and group from the atomic number (lanthanides/actinides get group "f-block")
  const STARTS = [1, 3, 11, 19, 37, 55, 87, 119];
  for (const e of EL) {
    const p = STARTS.findIndex((s, k) => e.z >= s && e.z < STARTS[k + 1]) + 1, k = e.z - STARTS[p - 1] + 1, len = [2, 8, 8, 18, 18, 32, 32][p - 1];
    e.period = p;
    if (p === 1) e.group = e.z === 1 ? 1 : 18;
    else if (len === 8) e.group = k <= 2 ? k : k + 10;
    else if (len === 18) e.group = k;
    else e.group = k <= 2 ? k : k >= 17 ? k - 14 : 'f-block';
    const z = e.z;
    e.kind = [2, 10, 18, 36, 54, 86, 118].includes(z) ? 'noble gas'
      : [9, 17, 35, 53, 85, 117].includes(z) ? 'halogen'
      : [1, 6, 7, 8, 15, 16, 34].includes(z) ? 'nonmetal'
      : [5, 14, 32, 33, 51, 52].includes(z) ? 'metalloid'
      : [3, 11, 19, 37, 55, 87].includes(z) ? 'alkali metal'
      : [4, 12, 20, 38, 56, 88].includes(z) ? 'alkaline earth metal'
      : z >= 57 && z <= 71 ? 'lanthanide' : z >= 89 && z <= 103 ? 'actinide'
      : e.group >= 3 && e.group <= 12 ? 'transition metal' : 'post-transition metal';
  }

  const CONSTANTS = [
    ['Pi', 'π', '3.14159265358979323846', 'circumference ÷ diameter of any circle'],
    ['Euler’s number', 'e', '2.71828182845904523536', 'the base where (eˣ)′ = eˣ'],
    ['Golden ratio', 'φ', '1.61803398874989484820', '(1 + √5) / 2'],
    ['Square root of 2', '√2', '1.41421356237309504880', 'diagonal of a unit square'],
    ['Tau', 'τ', '6.28318530717958647692', '2π, one full turn in radians'],
    ['Euler–Mascheroni constant', 'γ', '0.57721566490153286060', 'limit of (1 + 1/2 + … + 1/n) − ln n'],
    ['Speed of light', 'c', '299,792,458 m/s', 'exact, by definition of the metre'],
    ['Gravitational constant', 'G', '6.67430 × 10⁻¹¹ m³ kg⁻¹ s⁻²', 'F = G m₁m₂ / r²'],
    ['Planck constant', 'h', '6.62607015 × 10⁻³⁴ J s', 'exact; E = h f'],
    ['Reduced Planck constant', 'ħ', '1.054571817 × 10⁻³⁴ J s', 'h / 2π'],
    ['Elementary charge', 'e', '1.602176634 × 10⁻¹⁹ C', 'exact; charge of a proton'],
    ['Boltzmann constant', 'k', '1.380649 × 10⁻²³ J/K', 'exact; links temperature to energy'],
    ['Avogadro constant', 'Nₐ', '6.02214076 × 10²³ /mol', 'exact; particles in one mole'],
    ['Gas constant', 'R', '8.314462618 J/(mol K)', 'Nₐ × k'],
    ['Electron mass', 'mₑ', '9.1093837 × 10⁻³¹ kg', ''],
    ['Proton mass', 'mₚ', '1.67262192 × 10⁻²⁷ kg', 'about 1836 electron masses'],
    ['Neutron mass', 'mₙ', '1.67492750 × 10⁻²⁷ kg', ''],
    ['Fine-structure constant', 'α', '1 / 137.035999', 'strength of electromagnetism'],
    ['Vacuum permittivity', 'ε₀', '8.8541878 × 10⁻¹² F/m', ''],
    ['Vacuum permeability', 'μ₀', '1.25663706 × 10⁻⁶ N/A²', ''],
    ['Stefan–Boltzmann constant', 'σ', '5.670374 × 10⁻⁸ W m⁻² K⁻⁴', 'P = σ T⁴ per area'],
    ['Standard gravity', 'g', '9.80665 m/s²', 'exact; defined value'],
    ['Astronomical unit', 'au', '149,597,870,700 m', 'exact; about the Earth–Sun distance'],
    ['Light-year', 'ly', '9.4607 × 10¹⁵ m', 'distance light goes in a Julian year'],
    ['Parsec', 'pc', '3.0857 × 10¹⁶ m', 'about 3.26 light-years'],
    ['Absolute zero', '0 K', '−273.15 °C', 'the coldest possible temperature'],
    ['Hubble constant', 'H₀', '≈ 67–73 km/s/Mpc', 'measurements still disagree'],
  ];

  // name, diameter km, mean distance from Sun (million km), day length, year length, moons, surface gravity m/s²
  const PLANETS = [
    ['Mercury', 4879, 57.9, '58.6 Earth days (sidereal)', '88 days', 0, 3.7],
    ['Venus', 12104, 108.2, '243 Earth days, spinning backwards', '225 days', 0, 8.9],
    ['Earth', 12742, 149.6, '23 h 56 min', '365.25 days', 1, 9.8],
    ['Mars', 6779, 227.9, '24 h 37 min', '687 days', 2, 3.7],
    ['Jupiter', 139820, 778.5, '9 h 56 min', '11.86 years', '95+', 24.8],
    ['Saturn', 116460, 1433.5, '10 h 34 min', '29.46 years', '140+', 10.4],
    ['Uranus', 50724, 2872.5, '17 h 14 min, tipped on its side', '84 years', 28, 8.9],
    ['Neptune', 49244, 4495.1, '16 h 6 min', '164.8 years', 16, 11.2],
    ['Pluto (dwarf)', 2377, 5906.4, '6.4 Earth days', '248 years', 5, 0.6],
  ];

  const SHAPES = [
    ['Circle', 'A = πr²', 'C = 2πr'],
    ['Square', 'A = s²', 'P = 4s'],
    ['Rectangle', 'A = l·w', 'P = 2(l + w)'],
    ['Triangle', 'A = ½·b·h', 'Heron: A = √(s(s−a)(s−b)(s−c))'],
    ['Trapezoid', 'A = ½(a + b)·h', ''],
    ['Parallelogram', 'A = b·h', ''],
    ['Ellipse', 'A = π·a·b', 'C ≈ π(3(a+b) − √((3a+b)(a+3b)))'],
    ['Regular hexagon', 'A = (3√3 / 2)·s²', 'P = 6s'],
    ['Sphere', 'V = (4/3)πr³', 'S = 4πr²'],
    ['Cube', 'V = s³', 'S = 6s²'],
    ['Cylinder', 'V = πr²h', 'S = 2πr(r + h)'],
    ['Cone', 'V = (1/3)πr²h', 'S = πr(r + √(r² + h²))'],
    ['Pyramid', 'V = (1/3)·base·h', ''],
    ['Torus', 'V = 2π²Rr²', 'S = 4π²Rr'],
  ];

  const GREEK = 'Α α alpha|Β β beta|Γ γ gamma|Δ δ delta|Ε ε epsilon|Ζ ζ zeta|Η η eta|Θ θ theta|Ι ι iota|Κ κ kappa|Λ λ lambda|Μ μ mu|Ν ν nu|Ξ ξ xi|Ο ο omicron|Π π pi|Ρ ρ rho|Σ σ sigma|Τ τ tau|Υ υ upsilon|Φ φ phi|Χ χ chi|Ψ ψ psi|Ω ω omega'
    .split('|').map(s => s.split(' '));

  const MORSE = { a: '.-', b: '-...', c: '-.-.', d: '-..', e: '.', f: '..-.', g: '--.', h: '....', i: '..', j: '.---', k: '-.-', l: '.-..', m: '--', n: '-.', o: '---', p: '.--.', q: '--.-', r: '.-.', s: '...', t: '-', u: '..-', v: '...-', w: '.--', x: '-..-', y: '-.--', z: '--..',
    0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.', '.': '.-.-.-', ',': '--..--', '?': '..--..', '!': '-.-.--', '/': '-..-.', '@': '.--.-.', '=': '-...-', '-': '-....-', ':': '---...', "'": '.----.' };

  return { EL, CONSTANTS, PLANETS, SHAPES, GREEK, MORSE };
})();
