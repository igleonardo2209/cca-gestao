import { ES_T, ES_TIT, ES_FALA } from './aulas-textos';
import { logo, Pedido, STAR } from './base';

/** Personagem dos diálogos: cores e tipo de cabelo. */
type Pessoa = Record<'pele' | 'somb' | 'cab' | 'luz' | 'camisa' | 'dobra' | 'tipo', string>;
/** Duas falas (idioma e tradução) e o gesto de cada personagem. */
type Quadro = [string[], string[], string, string];

function paraAulasBase(pd: Pedido): string {
  const es = pd.lang === 'es',
    tit = (t: string) => (es ? ES_TIT[t] || t : t);
  const C = es ? '#a9141c' : '#14175c',
    V = es ? '#c99700' : '#d5101a';
  const caixa = (n: number, t: string, corpo: string) =>
    `<div style="flex:none;border:2px solid ${C};border-radius:14px;overflow:hidden;display:flex;flex-direction:column"><div style="background:${C};color:#fff;padding:5px 14px;font-size:12px;font-weight:800;letter-spacing:1px;text-transform:uppercase;border-bottom:3px solid ${V}">${n}. ${tit(t)}</div><div style="padding:2px 14px 3px;flex:1">${corpo}</div></div>`;
  const IPA: Record<string, string> = {
    'Hello! / Hi!': 'relôu · rái',
    'Good morning!': 'gud mórnin',
    'Good afternoon!': 'gud éfternún',
    'Good evening!': 'gud ívnin',
    'How are you?': 'ráu ár iú',
    "I'm good, thanks.": 'áim gud, ténks',
    'Nice to meet you.': 'náis tu mít iú',
    "What's up?": 'uátis upi',
    'Hey there!': 'rêi dér',
    "How's it going?": 'ráuz it gôuin',
    "What's new?": 'uátis niú',
    'Long time no see!': 'lóng táim nôu sí',
    'Not much.': 'nót mâtch',
    'Pretty good!': 'príri gud',
    'Goodbye! / Bye!': 'gud bái · bái',
    'See you later!': 'sí iú lêirer',
    'See you tomorrow!': 'sí iú tumórou',
    'Catch you later!': 'kétch iú lêirer',
    'Take care!': 'têik kér',
    'Have a good day!': 'rév a gud dêi',
    'Good night!': 'gud náit',
    'My name is…': 'mái nêim iz',
    "I'm … years old.": 'áim … íars ôuld',
    "I'm from Brazil.": 'áim from brazíl',
    'I live in…': 'ái liv in',
    'I like…': 'ái láik',
    "I don't like…": 'ái dôunt láik',
    "What's your name?": 'uátis iór nêim',
    "I am (I'm)": 'ái ém · áim',
    "You are (You're)": 'iú ár · iór',
    "He is (He's)": 'rí iz · ríz',
    "She is (She's)": 'xí iz · xíz',
    "It is (It's)": 'it iz · its',
    "We are (We're)": 'uí ár · uír',
    "They are (They're)": 'dêi ár · dér',
    'Can you repeat, please?': 'kén iú ripít, plíz',
    'Speak slowly, please.': 'spík slôuli, plíz',
    "I don't understand.": 'ái dôunt ândersténd',
    'What does it mean?': 'uát dâz it mín',
    'How can I say… in English?': 'ráu kén ái sêi … in ínglish',
    'May I go to the restroom?': 'mêi ái gôu tu dâ réstrum',
    'Thank you, teacher!': 'ténk iú, títcher',
    'Think in English.': 'tínk in ínglish',
    'Use your phone in English.': 'iúz iór fôun in ínglish',
    'Sing along.': 'síng alóng',
    'Record yourself.': 'ricórd iorsélf',
    'Review with flashcards.': 'riviú uíf fléxkards',
    'Study with a friend.': 'stâdi uíf a frénd',
  };
  const fon = (en: string) =>
    es
      ? `<div style="font-weight:400;font-size:10.5px;line-height:13px;color:#8a1c22">${ES_T[en][2]}</div>`
      : `<div style="font-weight:400;font-size:10.5px;line-height:13px;color:#8a1c22">${IPA[en] || ''}</div>`;
  const pares = (l: string[][]) =>
    l
      .map(([k, p], i) => {
        const [en, pt] = es ? ES_T[k] : [k, p];
        return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:2.5px 0;font-size:11.5px;line-height:14px;${i ? 'border-top:1px solid #e3e5f3' : ''}"><div><b style="color:${C}">${en}</b>${fon(k)}</div><span style="color:#5b6090;text-align:right">${pt}</span></div>`;
      })
      .join('');
  const dicas = [
    ['Think in English.', 'Nomeie em inglês as coisas que você vê no dia a dia.'],
    ['Use your phone in English.', 'Mude o idioma do celular e aprenda sem perceber.'],
    ['Sing along.', 'Escolha uma música, leia a letra e cante junto.'],
    ['Record yourself.', 'Grave um áudio, ouça e compare a sua pronúncia.'],
    ['Review with flashcards.', 'Revise 10 palavras por dia em cartões.'],
    ['Study with a friend.', 'Pratique diálogos curtos com um colega.'],
  ];
  const UM = [
      'one',
      'two',
      'three',
      'four',
      'five',
      'six',
      'seven',
      'eight',
      'nine',
      'ten',
      'eleven',
      'twelve',
      'thirteen',
      'fourteen',
      'fifteen',
      'sixteen',
      'seventeen',
      'eighteen',
      'nineteen',
    ],
    DEZ = ['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const nome = (n: number): string =>
    n === 100
      ? 'one hundred'
      : n < 20
        ? UM[n - 1]
        : DEZ[Math.floor(n / 10) - 2] + (n % 10 ? '-' + UM[(n % 10) - 1] : '');
  const ABC = [
    ['A', 'êi'],
    ['B', 'bí'],
    ['C', 'sí'],
    ['D', 'dí'],
    ['E', 'í'],
    ['F', 'éf'],
    ['G', 'djí'],
    ['H', 'êitch'],
    ['I', 'ái'],
    ['J', 'djêi'],
    ['K', 'kêi'],
    ['L', 'él'],
    ['M', 'ém'],
    ['N', 'én'],
    ['O', 'ôu'],
    ['P', 'pí'],
    ['Q', 'kiú'],
    ['R', 'ár'],
    ['S', 'és'],
    ['T', 'tí'],
    ['U', 'iú'],
    ['V', 'ví'],
    ['W', 'dâbliu'],
    ['X', 'éks'],
    ['Y', 'uái'],
    ['Z', 'zí'],
  ];
  const ABC_ES = [
    ['A', 'á'],
    ['B', 'bê'],
    ['C', 'sê'],
    ['D', 'dê'],
    ['E', 'ê'],
    ['F', 'éfe'],
    ['G', 'rrê'],
    ['H', 'átche'],
    ['I', 'í'],
    ['J', 'rrôta'],
    ['K', 'ká'],
    ['L', 'éle'],
    ['M', 'éme'],
    ['N', 'êne'],
    ['Ñ', 'ênhe'],
    ['O', 'ô'],
    ['P', 'pê'],
    ['Q', 'kú'],
    ['R', 'érre'],
    ['S', 'ésse'],
    ['T', 'tê'],
    ['U', 'ú'],
    ['V', 'úve'],
    ['W', 'úve dôble'],
    ['X', 'ékis'],
    ['Y', 'iê'],
    ['Z', 'sêta'],
  ];
  const N_ES = [
      'uno',
      'dos',
      'tres',
      'cuatro',
      'cinco',
      'seis',
      'siete',
      'ocho',
      'nueve',
      'diez',
      'once',
      'doce',
      'trece',
      'catorce',
      'quince',
      'dieciséis',
      'diecisiete',
      'dieciocho',
      'diecinueve',
      'veinte',
    ],
    D_ES: Record<number, string> = {
      20: 'veinte',
      30: 'treinta',
      40: 'cuarenta',
      50: 'cincuenta',
      60: 'sesenta',
      70: 'setenta',
      80: 'ochenta',
      90: 'noventa',
    },
    C_ES = [
      'cien',
      'doscientos',
      'trescientos',
      'cuatrocientos',
      'quinientos',
      'seiscientos',
      'setecientos',
      'ochocientos',
      'novecientos',
    ];
  const lin = (l: (string | number)[][], cols: number, rows: number) =>
    `<div style="display:grid;grid-auto-flow:column;grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${rows},29px);column-gap:8px;row-gap:3px">${l.map(([n, t], i) => `<div style="display:flex;align-items:center;gap:8px;padding:0 8px;border-radius:7px;background:${(i % rows) % 2 ? '#fff' : '#eceefc'};white-space:nowrap"><b style="width:36px;flex:none;text-align:right;font-size:14.5px;color:${V}">${n}</b><span style="font-size:11.5px;font-weight:700;color:${C}">${t}</span></div>`).join('')}</div>`;
  const dica = (t: string) =>
    `<div style="margin-top:7px;padding:6px 10px;border-radius:8px;border:1.5px dashed ${V};font-size:12px;line-height:17px;color:${C};text-align:center">${t}</div>`;
  const abc = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">${(es ? ABC_ES : ABC).map(([l, p]) => `<div style="background:#eceefc;border-radius:8px;text-align:center;padding:7px 0 8px"><div style="font-size:19px;font-weight:800;line-height:23px;color:${C}">${l} ${l.toLowerCase()}</div><div style="font-size:12px;line-height:15px;color:#8a1c22">${p}</div></div>`).join('')}</div>`;
  const cem = `<section class="pg retrato" style="padding:28px 30px 20px;gap:12px">
<div style="background:${C};border-radius:16px;border-bottom:6px solid ${V};height:112px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 24px 0 16px;color:#fff">${logo(200, 80)}<div style="text-align:right"><div>${STAR(12, V)}${STAR(16, '#fff')}${STAR(22, V)}${STAR(16, '#fff')}${STAR(12, V)}</div><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px">ABC &amp; 123</div><div style="font-size:12px;font-weight:700;letter-spacing:4px">ALPHABET · 1 TO 1000</div></div></div>
${caixa(1, 'Alphabet · Alfabeto', abc)}
${caixa(
  2,
  'Numbers 1 to 20 · Números',
  lin(
    Array.from({ length: 20 }, (_, i) => [i + 1, es ? N_ES[i] : nome(i + 1)]),
    4,
    5,
  ),
)}
${caixa(
  3,
  'Tens · Dezenas',
  lin(
    [20, 30, 40, 50, 60, 70, 80, 90].map((n) => [n, es ? D_ES[n] : nome(n)]),
    4,
    2,
  ) +
    dica(
      es
        ? `Patrón: <b>dezena + y + unidade</b> · 21 = veintiuno · 35 = treinta y cinco · 99 = noventa y nueve`
        : `Pattern: <b>dezena + unidade</b> · 21 = twenty-one · 35 = thirty-five · 99 = ninety-nine`,
    ),
)}
${caixa(4, 'Hundreds · Centenas', lin([...[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => [n * 100, es ? C_ES[n - 1] : UM[n - 1] + ' hundred']), [1000, es ? 'mil' : 'one thousand']], 2, 5) + dica(es ? `Patrón: <b>centena + resto</b><br>105 = ciento cinco · 250 = doscientos cincuenta · 999 = novecientos noventa y nueve` : `Pattern: <b>centena + and + resto</b><br>105 = one hundred and five · 250 = two hundred and fifty · 999 = nine hundred and ninety-nine`))}
<div style="margin-top:auto;border-top:4px solid ${V};padding-top:8px;text-align:center;font-size:13px;font-weight:700;color:${V};flex:none">${STAR(14, V)} Every class counts. Keep flying high! ${STAR(14, V)}</div>
</section>`;
  if (pd.aula === 'num') return cem;
  if (pd.aula === 'draw') {
    return `<section class="pg" style="padding:24px"><div style="flex:1;position:relative;border:10px solid ${C};border-radius:22px"><div style="position:absolute;inset:5px;border:3px solid ${V};border-radius:9px"></div><div style="position:absolute;left:50%;top:-10px;transform:translateX(-50%);background:${C};border-radius:0 0 18px 18px;border-bottom:5px solid ${V};padding:6px 22px 8px;display:flex">${logo(170, 74)}</div><div style="position:absolute;left:62px;right:62px;top:24px;display:flex;justify-content:space-between;font-size:14px;font-weight:700;color:${C}">${[
      [['Name:', 1]],
      [
        ['Teacher:', 1.7],
        ['Date:', 1],
      ],
    ]
      .map(
        (g) =>
          `<div style="width:335px;display:flex;gap:14px">${g.map(([t, f]) => `<div style="flex:${f};display:flex;gap:7px;align-items:flex-end">${t}<span style="flex:1;border-bottom:1.5px solid ${C};height:20px"></span></div>`).join('')}</div>`,
      )
      .join(
        '',
      )}</div><span style="position:absolute;left:18px;top:18px">${STAR(24, V)}</span><span style="position:absolute;right:18px;top:18px">${STAR(24, V)}</span><span style="position:absolute;left:18px;bottom:18px">${STAR(24, V)}</span><span style="position:absolute;right:18px;bottom:18px">${STAR(24, V)}</span></div></section>`;
  }
  if (pd.aula === 'talk') {
    const P = {
      ana: {
        pele: '#eebb90',
        somb: '#d99c6d',
        cab: '#3b2317',
        luz: '#6a4029',
        camisa: '#d5101a',
        dobra: '#a80c14',
        tipo: 'longo',
      },
      ben: {
        pele: '#94603f',
        somb: '#7a4a2d',
        cab: '#19130f',
        luz: '#3d3029',
        camisa: '#2f6fd0',
        dobra: '#22539f',
        tipo: 'curto',
      },
      lia: {
        pele: '#f8d2b4',
        somb: '#e5ae8b',
        cab: '#c56a1c',
        luz: '#e8923c',
        camisa: '#1f9d6b',
        dobra: '#167450',
        tipo: 'coque',
      },
      tom: {
        pele: '#f1c29d',
        somb: '#d9a078',
        cab: '#6b4626',
        luz: '#96693f',
        camisa: '#f0ad00',
        dobra: '#c48800',
        tipo: 'topete',
      },
      eva: {
        pele: '#75492f',
        somb: '#5d3722',
        cab: '#1d1311',
        luz: '#42302a',
        camisa: '#8250c9',
        dobra: '#623a9e',
        tipo: 'black',
      },
    };
    const L = '#2a1d33';
    const boneco = (p: Pessoa, x: number, gesto: string, dir: number, fala: boolean) => {
      const s = `stroke="${L}" stroke-width="1.6" stroke-linejoin="round"`;
      const atras =
        p.tipo === 'longo'
          ? `<path d="M-27 4 Q-30 -31 0 -30 Q30 -31 27 4 Q27 28 33 38 Q18 45 8 36 L-8 36 Q-18 45 -33 38 Q-27 28 -27 4Z" fill="${p.cab}" ${s}/>`
          : p.tipo === 'black'
            ? `<path d="M-30 10 C-44 4 -40 -18 -29 -21 C-30 -35 -12 -40 -3 -34 C6 -43 27 -37 27 -23 C40 -21 43 2 31 9 C36 23 20 28 14 20 L-14 20 C-22 28 -36 22 -30 10Z" fill="${p.cab}" ${s}/>`
            : p.tipo === 'coque'
              ? `<circle cx="0" cy="-28" r="12" fill="${p.cab}" ${s}/><path d="M-7 -33 q7 -5 13 1" stroke="${p.luz}" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
              : '';
      const frente =
        p.tipo === 'topete'
          ? `<path d="M-23 0 C-28 -20 -12 -28 -2 -25 C6 -38 27 -32 26 -20 C24 -23 20 -22 19 -20 C25 -15 24 -5 23 0 C19 -12 12 -14 4 -13 C-8 -10 -19 -12 -23 0Z" fill="${p.cab}" ${s}/>`
          : p.tipo === 'curto'
            ? `<path d="M-23 -1 C-27 -34 27 -34 23 -1 C20 -12 16 -14 10 -14 L-10 -14 C-16 -14 -20 -12 -23 -1Z" fill="${p.cab}" ${s}/>`
            : p.tipo === 'black'
              ? `<path d="M-22 -4 C-22 -30 22 -30 22 -4 C14 -16 6 -11 0 -16 C-6 -11 -14 -16 -22 -4Z" fill="${p.cab}"/>`
              : `<path d="M-23 2 C-28 -32 28 -32 23 2 C19 -9 12 -15 6 -18 C1 -8 -12 -6 -23 2Z" fill="${p.cab}" ${s}/>`;
      const brilho = `<path d="M-13 -20 Q-4 -26 7 -23" stroke="${p.luz}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
      const braco = (k: number, pose: string) => {
        const cam =
          pose === 'oi'
            ? `M${20 * k} 40 Q${42 * k} 52 ${42 * k} 18`
            : pose === 'copo'
              ? `M${20 * k} 40 Q${34 * k} 68 ${38 * k} 48`
              : `M${21 * k} 40 Q${33 * k} 60 ${29 * k} 84`;
        const [mx, my] =
          pose === 'oi' ? [42 * k, 12] : pose === 'copo' ? [39 * k, 45] : [29 * k, 87];
        return `<path d="${cam}" stroke="${L}" stroke-width="14.5" fill="none" stroke-linecap="round"/><path d="${cam}" stroke="${p.camisa}" stroke-width="11.5" fill="none" stroke-linecap="round"/><circle cx="${mx}" cy="${my}" r="7" fill="${p.pele}" ${s}/>${pose === 'oi' ? `<path d="M${mx - 4} ${my - 5}l-2 -6M${mx} ${my - 7}v-7M${mx + 4} ${my - 5}l2 -6" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M${mx - 4} ${my - 5}l-2 -6M${mx} ${my - 7}v-7M${mx + 4} ${my - 5}l2 -6" stroke="${p.pele}" stroke-width="2.6" stroke-linecap="round"/>` : ''}${pose === 'copo' ? `<g transform="translate(${mx},${my - 9})"><path d="M-9 -9 h18 l-3 22 h-12 Z" fill="#fff" ${s}/><rect x="-10.5" y="-13" width="21" height="5" rx="2" fill="#5a3320"/><rect x="-7.5" y="-3" width="15" height="8" fill="#c99363"/></g>` : ''}`;
      };
      const olho = (cx: number) =>
        `<ellipse cx="${cx}" cy="1" rx="4.3" ry="5" fill="#fff" stroke="${L}" stroke-width="1"/><circle cx="${cx + 1.4 * dir}" cy="1.8" r="2.7" fill="${L}"/><circle cx="${cx + 1.4 * dir + 1}" cy=".6" r=".9" fill="#fff"/>`;
      const boca = fala
        ? `<path d="M${-8 + 2 * dir} 11 Q${2 * dir} 26 ${8 + 2 * dir} 11 Z" fill="#7a1f2b" ${s}/><path d="M${-4 + 2 * dir} 17.5 q4 -3 8 0 q-4 3 -8 0Z" fill="#f0707c"/>`
        : `<path d="M${-7 + 2 * dir} 12 q7 7 14 0" stroke="${L}" stroke-width="2" fill="none" stroke-linecap="round"/>`;
      return `<g transform="translate(${x},134)">${atras}<path d="M-30 80 L-27 48 Q-25 27 -8 25 L8 25 Q25 27 27 48 L30 80 Z" fill="${p.camisa}" ${s}/><path d="M12 30 Q22 36 23 52 L26 80 L17 80 Z" fill="${p.dobra}"/><path d="M-7 14 h14 v13 q-7 7 -14 0 Z" fill="${p.somb}" ${s}/><path d="M-11 26 Q0 40 11 26" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="-22" cy="3" r="5.5" fill="${p.pele}" ${s}/><circle cx="22" cy="3" r="5.5" fill="${p.pele}" ${s}/><path d="M-22 -4 C-22 -31 22 -31 22 -4 C22 16 11 24 0 24 C-11 24 -22 16 -22 -4Z" fill="${p.pele}" ${s}/>${frente}${brilho}<path d="M${-13 + 2 * dir} -8 q5 -4 10 -1M${3 + 2 * dir} -9 q5 -3 10 1" stroke="${L}" stroke-width="2" fill="none" stroke-linecap="round"/>${olho(-8 + 2 * dir)}${olho(8 + 2 * dir)}<path d="M${2 * dir} 4 q${3 * dir} 4 0 6" stroke="${p.somb}" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="${-14 + dir}" cy="10" rx="4.5" ry="2.8" fill="#f0606a" opacity=".35"/><ellipse cx="${14 + dir}" cy="10" rx="4.5" ry="2.8" fill="#f0606a" opacity=".35"/>${boca}${braco(-1, dir < 0 ? gesto : '')}${braco(1, dir > 0 ? gesto : '')}</g>`;
    };
    const nuvem = (x: number, y: number, k: number) =>
      `<g transform="translate(${x},${y}) scale(${k})" fill="#fff"><circle cx="0" cy="6" r="9"/><circle cx="13" cy="0" r="12"/><circle cx="27" cy="6" r="9"/><rect x="0" y="5" width="27" height="10"/></g>`;
    const parede = (c1: string, c2: string, y: number) =>
      `<rect width="236" height="207" fill="${c1}"/><rect y="${y}" width="236" height="${207 - y}" fill="${c2}"/><rect y="${y}" width="236" height="3" fill="#00000018"/>`;
    const FUNDO = {
      escola:
        parede('#fdf1d8', '#e9c794', 168) +
        `<rect x="62" y="96" width="112" height="62" rx="4" fill="#2f6b4f" stroke="#a5713d" stroke-width="5"/><text x="118" y="122" text-anchor="middle" font-size="17" font-weight="800" fill="#fff">ABC</text><text x="118" y="141" text-anchor="middle" font-size="11" font-weight="700" fill="#ffe28a">Welcome!</text><rect x="70" y="158" width="96" height="4" fill="#8a5a34"/><rect x="146" y="154" width="12" height="4" rx="1" fill="#fff"/>`,
      cafe:
        parede('#f6e3d0', '#c9a07a', 172) +
        `<rect x="76" y="94" width="84" height="24" rx="6" fill="#6e3a20"/><text x="118" y="111" text-anchor="middle" font-size="13" font-weight="800" fill="#fff">☕ CAFÉ</text><rect x="74" y="139" width="88" height="4" fill="#8a5a34"/><g fill="#fff" stroke="#8a5a34" stroke-width="1.5"><path d="M82 128h13v11h-13zM103 128h13v11h-13zM124 128h13v11h-13zM144 128h13v11h-13z"/></g>`,
      parque:
        `<rect width="236" height="207" fill="#bfe6fb"/>` +
        nuvem(14, 100, 0.8) +
        nuvem(150, 104, 1) +
        `<g transform="translate(108,110)"><g stroke="#ffc81a" stroke-width="3" stroke-linecap="round"><path d="M0 -20v-7M0 20v7M-20 0h-7M20 0h7M-14 -14l-5 -5M14 -14l5 -5M-14 14l-5 5M14 14l5 5"/></g><circle r="14" fill="#ffc81a"/></g><path d="M0 176 Q60 150 120 172 T236 166 V207 H0Z" fill="#8fd07a"/><rect x="132" y="148" width="9" height="30" fill="#8a5a34"/><g fill="#4fa85a"><circle cx="126" cy="146" r="15"/><circle cx="148" cy="146" r="15"/><circle cx="137" cy="132" r="17"/></g><path d="M0 188 Q118 170 236 188 V207 H0Z" fill="#6cbf6a"/>`,
      rua: `<rect width="236" height="207" fill="#ffd9a8"/><rect y="0" width="236" height="120" fill="#fde9cf"/><g fill="#8f8fc4"><rect x="0" y="128" width="40" height="60"/><rect x="62" y="112" width="34" height="76"/><rect x="190" y="120" width="46" height="68"/></g><rect x="100" y="104" width="62" height="84" fill="#6b63a8"/><rect x="104" y="112" width="54" height="17" rx="3" fill="#d5101a"/><text x="131" y="124" text-anchor="middle" font-size="10" font-weight="800" fill="#fff">CINEMA</text><g fill="#ffe28a"><path d="M110 138h12v12h-12zM140 138h12v12h-12zM110 160h12v28h-12zM140 160h12v28h-12z"/></g><g fill="#fff" opacity=".7"><path d="M8 138h8v9h-8zM24 138h8v9h-8zM70 122h8v9h-8zM82 122h8v9h-8zM200 130h8v9h-8zM218 130h8v9h-8z"/></g><rect y="188" width="236" height="19" fill="#9aa0b4"/><path d="M20 198h30M90 198h30M160 198h30" stroke="#fff" stroke-width="3"/>`,
    };
    const BALCAO = `<path d="M-2 180 h86 v29 h-86 Z" fill="#a9693c" stroke="${L}" stroke-width="1.6"/><rect x="-4" y="174" width="92" height="8" rx="2" fill="#7a4526" stroke="${L}" stroke-width="1.6"/>`;
    const balao = ([k, pt]: string[], lado: number) => {
      const en = es ? ES_FALA[k] : k;
      return `<div style="align-self:${lado ? 'flex-end' : 'flex-start'};position:relative;max-width:88%;background:#fff;border:1.8px solid ${C};border-radius:12px;padding:3px 9px 4px;line-height:13px"><div style="font-size:11.5px;font-weight:800;color:${C}">${en}</div><div style="font-size:9.5px;color:#5b6090">${pt}</div><i style="position:absolute;bottom:-6px;${lado ? 'right' : 'left'}:20px;width:9px;height:9px;background:#fff;border-right:1.8px solid ${C};border-bottom:1.8px solid ${C};transform:rotate(45deg)"></i></div>`;
    };
    const cena = (
      titulo: string,
      fundo: keyof typeof FUNDO,
      a: Pessoa,
      b: Pessoa,
      quadros: Quadro[],
    ) =>
      `<div style="flex:none"><div style="display:inline-block;background:${C};color:#fff;border-radius:8px 8px 0 0;border-bottom:3px solid ${V};padding:3px 14px;font-size:12px;font-weight:800;letter-spacing:.6px;text-transform:uppercase">${tit(titulo)}</div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px">${quadros.map(([f1, f2, g1, g2], n) => `<div style="height:211px;border:2px solid ${C};border-radius:10px;overflow:hidden;position:relative;display:flex;flex-direction:column"><div style="display:flex;flex-direction:column;gap:8px;padding:6px 6px 0;position:relative;z-index:1">${balao(f1, 0)}${balao(f2, 1)}</div><svg viewBox="0 0 236 207" preserveAspectRatio="xMidYMax slice" style="position:absolute;inset:0;width:100%;height:100%;display:block">${FUNDO[fundo]}${boneco(a, fundo === 'cafe' ? 40 : 40, g1, 1, n !== 1)}${boneco(b, 196, g2, -1, n === 1)}${fundo === 'cafe' ? BALCAO : ''}</svg><b style="position:absolute;right:5px;bottom:4px;width:16px;height:16px;border-radius:50%;background:${V};color:#fff;font-size:9.5px;display:flex;align-items:center;justify-content:center">${n + 1}</b></div>`).join('')}</div></div>`;
    return `<section class="pg retrato" style="padding:16px 30px 12px;gap:8px">
<div style="background:${C};border-radius:16px;border-bottom:6px solid ${V};height:90px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 24px 0 16px;color:#fff">${logo(200, 80)}<div style="text-align:right"><div>${STAR(12, V)}${STAR(16, '#fff')}${STAR(22, V)}${STAR(16, '#fff')}${STAR(12, V)}</div><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px">SMALL TALK</div><div style="font-size:12px;font-weight:700;letter-spacing:4px">DAILY CONVERSATIONS</div></div></div>
${cena('1. At school · Na escola', 'escola', P.ana, P.ben, [
  [
    ['Hi! How are you?', 'Oi! Como você está?'],
    ["I'm good, thanks. And you?", 'Estou bem. E você?'],
    'oi',
    '',
  ],
  [
    ['Pretty good! Are you new here?', 'Tudo ótimo! Você é novo aqui?'],
    ["Yes, I am. I'm Ben.", 'Sou, sim. Eu sou o Ben.'],
    '',
    'oi',
  ],
  [
    ["I'm Ana. Nice to meet you!", 'Sou a Ana. Prazer!'],
    ['Nice to meet you too!', 'O prazer é meu!'],
    'oi',
    'oi',
  ],
])}
${cena('2. At the coffee shop · Na cafeteria', 'cafe', P.lia, P.tom, [
  [
    ['Good morning! Can I help you?', 'Bom dia! Posso ajudar?'],
    ['A coffee, please.', 'Um café, por favor.'],
    'oi',
    '',
  ],
  [['Small or large?', 'Pequeno ou grande?'], ['Small, please.', 'Pequeno, por favor.'], '', ''],
  [
    ['Here you are.', 'Aqui está.'],
    ['Thank you! Have a good day!', 'Obrigado! Tenha um bom dia!'],
    'copo',
    'oi',
  ],
])}
${cena('3. The weather · O tempo', 'parque', P.eva, P.ben, [
  [
    ['What a beautiful day!', 'Que dia lindo!'],
    ["Yes, it's so sunny!", 'Sim, está muito sol!'],
    'oi',
    '',
  ],
  [
    ['Do you like hot weather?', 'Você gosta de calor?'],
    ['Not really. I like cold days.', 'Não muito. Gosto de frio.'],
    '',
    '',
  ],
  [
    ['Really? I love summer!', 'Sério? Eu amo o verão!'],
    ['Enjoy your day, then!', 'Então aproveite o dia!'],
    '',
    'oi',
  ],
])}
${cena('4. The weekend · O fim de semana', 'rua', P.tom, P.ana, [
  [["What's up?", 'E aí?'], ['Not much. And you?', 'Nada de mais. E você?'], 'oi', ''],
  [
    ['Any plans for the weekend?', 'Planos para o fim de semana?'],
    ["I'm going to the movies.", 'Vou ao cinema.'],
    '',
    '',
  ],
  [
    ['Cool! Have fun!', 'Legal! Divirta-se!'],
    ['Thanks! See you later!', 'Valeu! Até mais!'],
    'oi',
    'oi',
  ],
])}
<div style="margin-top:auto;border-top:4px solid ${V};padding-top:5px;text-align:center;font-size:13px;font-weight:700;color:${V}">${STAR(14, V)} Every class counts. Keep flying high! ${STAR(14, V)}</div>
</section>`;
  }
  return `<section class="pg retrato" style="padding:16px 30px 12px;gap:8px">
<div style="background:${C};border-radius:16px;border-bottom:6px solid ${V};height:90px;flex:none;display:flex;align-items:center;justify-content:space-between;padding:0 24px 0 16px;color:#fff">${logo(200, 80)}<div style="text-align:right"><div>${STAR(12, V)}${STAR(16, '#fff')}${STAR(22, V)}${STAR(16, '#fff')}${STAR(12, V)}</div><div style="font-family:'Alfa Slab One',serif;font-size:36px;line-height:42px">ENGLISH TIPS</div><div style="font-size:12px;font-weight:700;letter-spacing:4px">FOR BEGINNERS</div></div></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:none">
${caixa(
  1,
  'Greetings · Cumprimentos',
  pares([
    ['Hello! / Hi!', 'Olá! / Oi!'],
    ['Good morning!', 'Bom dia!'],
    ['Good afternoon!', 'Boa tarde!'],
    ['Good evening!', 'Boa noite! (ao chegar)'],
    ['How are you?', 'Como você está?'],
    ["I'm good, thanks.", 'Estou bem, obrigado(a).'],
    ['Nice to meet you.', 'Prazer em conhecer.'],
  ]),
)}
${caixa(
  2,
  'Informal greetings · Cumprimentos',
  pares([
    ["What's up?", 'E aí?'],
    ['Hey there!', 'Ei, oi!'],
    ["How's it going?", 'Como vai?'],
    ["What's new?", 'Quais as novidades?'],
    ['Long time no see!', 'Quanto tempo!'],
    ['Not much.', 'Nada de mais.'],
    ['Pretty good!', 'Tudo ótimo!'],
  ]),
)}
${caixa(
  3,
  'Farewells · Despedidas',
  pares([
    ['Goodbye! / Bye!', 'Tchau!'],
    ['See you later!', 'Até mais!'],
    ['See you tomorrow!', 'Até amanhã!'],
    ['Catch you later!', 'Te vejo depois!'],
    ['Take care!', 'Se cuida!'],
    ['Have a good day!', 'Tenha um bom dia!'],
    ['Good night!', 'Boa noite! (ao sair)'],
  ]),
)}
${caixa(
  4,
  'About me · Sobre mim',
  pares([
    ['My name is…', 'Meu nome é…'],
    ["I'm … years old.", 'Eu tenho … anos.'],
    ["I'm from Brazil.", 'Sou do Brasil.'],
    ['I live in…', 'Eu moro em…'],
    ['I like…', 'Eu gosto de…'],
    ["I don't like…", 'Eu não gosto de…'],
    ["What's your name?", 'Qual é o seu nome?'],
  ]),
)}
${caixa(
  5,
  'Verb To Be · Ser / Estar',
  pares([
    ["I am (I'm)", 'Eu sou / estou'],
    ["You are (You're)", 'Você é / está'],
    ["He is (He's)", 'Ele é / está'],
    ["She is (She's)", 'Ela é / está'],
    ["It is (It's)", 'Ele / ela (coisas e animais)'],
    ["We are (We're)", 'Nós somos / estamos'],
    ["They are (They're)", 'Eles / elas são / estão'],
  ]),
)}
${caixa(
  6,
  'In class · Na sala de aula',
  pares([
    ['Can you repeat, please?', 'Pode repetir?'],
    ['Speak slowly, please.', 'Fale devagar.'],
    ["I don't understand.", 'Não entendi.'],
    ['What does it mean?', 'O que significa?'],
    ['How can I say… in English?', 'Como se diz… em inglês?'],
    ['May I go to the restroom?', 'Posso ir ao banheiro?'],
    ['Thank you, teacher!', 'Obrigado(a)!'],
  ]),
)}</div>
${caixa(
  7,
  'Study tips · Dicas de estudo',
  `<div style="display:grid;grid-template-columns:1fr 1fr;gap:3px 18px;padding:2px 0">${dicas
    .map(([k, p]) => {
      const [en, pt, pr] = es ? ES_T[k] : [k, p, IPA[k]];
      return `<div style="display:flex;gap:8px;font-size:11px;line-height:13px">${STAR(14, V)}<div><b>${en}</b> <span style="color:#8a1c22;font-size:10.5px">${pr || ''}</span><div style="color:#5b6090">${pt}</div></div></div>`;
    })
    .join('')}</div>`,
)}
<div style="margin-top:auto;border-top:4px solid ${V};padding-top:5px;text-align:center;font-size:13px;font-weight:700;color:${V}">${STAR(14, V)} Every class counts. Keep flying high! ${STAR(14, V)}</div>
</section>`;
}
export function paraAulas(pd: Pedido): string {
  const h = paraAulasBase(pd);
  if (pd.lang !== 'es') return h;
  return [
    ['>ENGLISH TIPS<', '>CONSEJOS<'],
    ['>English Tips<', '>CONSEJOS<'],
    ['FOR BEGINNERS', 'PARA PRINCIPIANTES'],
    ['>SMALL TALK<', '>CHARLAS<'],
    ['DAILY CONVERSATIONS', 'CONVERSACIONES DIARIAS'],
    ['ALPHABET · 1 TO 1000', 'ALFABETO · 1 A 1000'],
    ['Every class counts. Keep flying high!', '¡Cada clase cuenta! Sigue volando alto.'],
    ['>Welcome!<', '>¡Hola!<'],
    ['>CINEMA<', '>CINE<'],
    ['Name:', 'Nombre:'],
    ['Teacher:', 'Profesor:'],
    ['Date:', 'Fecha:'],
  ].reduce((s, [a, b]) => s.split(a).join(b), h);
}
