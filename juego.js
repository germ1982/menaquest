'use strict';
/* =====================================================================
 *  FASE 1 · LA ESCUELA  — el juego de acción (vista desde arriba, estilo Diablo)
 *  Controles: clic/toque = caminar o atacar · clic derecho, botón ✦ o barra espaciadora = poder 2
 *             1 / 2 = pociones · WASD o flechas = caminar directo · I = objetos · Esc = salir
 * ===================================================================== */
const TS = 48, MW = 72, MH = 30;
const SOLIDOS = new Set(['#', 'T', 'B', 'L', 'D', 'G']);
const ZONAS = [
    { n: 'Patio de entrada', x0: 0, x1: 22 }, { n: 'Pasillo de aulas', x0: 22, x1: 44 },
    { n: 'El comedor', x0: 44, x1: 59 }, { n: 'La cancha', x0: 59, x1: 72 },
];

/* tipos de enemigos: hp, dmg (golpe), vel (px/s), xp, r (radio), rango (de ataque), cd (entre golpes) */
const TIPOS = {
    zombi:    { n: 'Zombi',          hp: 34,   dmg: 5,  vel: 54,  xp: 8,   r: 14, rango: 22, cd: 1.1, aggro: 300, camisa: '#6a7a8c' },
    cono:     { n: 'Zombi Cono',     hp: 72,   dmg: 7,  vel: 48,  xp: 14,  r: 15, rango: 22, cd: 1.2, aggro: 300, camisa: '#b08a3a' },
    cubo:     { n: 'Zombi Cubo',     hp: 125,  dmg: 9,  vel: 42,  xp: 24,  r: 16, rango: 24, cd: 1.3, aggro: 300, camisa: '#7a4a6a' },
    corredor: { n: 'Zombi Corredor', hp: 26,   dmg: 4,  vel: 118, xp: 11,  r: 13, rango: 20, cd: 0.8, aggro: 380, camisa: '#c04a3a' },
    lanza:    { n: 'Zombi Jardinero', hp: 42,  dmg: 7,  vel: 40,  xp: 17,  r: 14, rango: 310, cd: 2.0, aggro: 360, camisa: '#3f7a4a', dist: true },
    jefe:     { n: 'ZOMBI MAYOR',    hp: 1900, dmg: 18, vel: 64,  xp: 320, r: 34, rango: 52, cd: 1.5, aggro: 420, camisa: '#2f5a8c', boss: true, escala: 1.9 },
};

const NOMBRES_ITEMS = {
    arma: ['Regla Mágica', 'Tijera del Terror', 'Lápiz Eléctrico', 'Compás Afilado', 'Pizarrón Volador'],
    armadura: ['Mochila Blindada', 'Guardapolvo Reforzado', 'Carpeta Escudo', 'Delantal Antizombi'],
    amuleto: ['Silbato de la Maestra', 'Llave del Aula', 'Medalla del Abanderado', 'Reloj del Recreo'],
};
const RAREZAS = [
    { n: 'común', c: '#e8e8e8', m: 1 }, { n: 'raro', c: '#ffe14d', m: 2.2 }, { n: 'legendario', c: '#ff9a2e', m: 4 },
];

let G = null;

/* ---------- sonido ---------- */
let AC = null;
function audio() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } if (AC && AC.state === 'suspended') AC.resume(); }
function beep(f0, f1, dur, type = 'square', vol = 0.05, delay = 0) {
    if (!AC) return;
    const tt = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, tt); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), tt + dur);
    g.gain.setValueAtTime(vol, tt); g.gain.exponentialRampToValueAtTime(0.0001, tt + dur);
    o.connect(g); g.connect(AC.destination); o.start(tt); o.stop(tt + dur);
}
const SFX = {
    disparo: () => beep(700, 1400, 0.1, 'triangle', 0.05), golpe: () => beep(220, 90, 0.08, 'square', 0.05),
    morir: () => beep(200, 40, 0.25, 'sawtooth', 0.06), dolor: () => beep(300, 120, 0.15, 'sawtooth', 0.06),
    nova: () => { beep(300, 1200, 0.3, 'sine', 0.07); beep(900, 200, 0.3, 'triangle', 0.04, 0.05); },
    rayo: () => { beep(1800, 200, 0.18, 'sawtooth', 0.05); beep(600, 1500, 0.1, 'square', 0.03, 0.04); },
    item: () => { beep(660, 660, 0.08); beep(990, 990, 0.14, 'square', 0.05, 0.08); },
    nivel: () => [523, 659, 784, 1046].forEach((f, i) => beep(f, f, 0.16, 'square', 0.06, i * 0.1)),
    pocion: () => beep(400, 800, 0.2, 'sine', 0.06), jefe: () => beep(90, 50, 0.7, 'sawtooth', 0.09),
};

/* ---------- el mapa ---------- */
function construirMapa() {
    const m = Array.from({ length: MH }, () => Array(MW).fill('#'));
    const tallar = (x1, y1, x2, y2) => { for (let y = y1; y <= y2; y++) for (let x = x1; x <= x2; x++) m[y][x] = '.'; };
    tallar(2, 6, 22, 24); tallar(22, 12, 44, 18); tallar(44, 6, 58, 24); tallar(58, 12, 59, 18); tallar(59, 5, 70, 25);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const poner = (x, y, c) => { if (m[y] && m[y][x] === '.') m[y][x] = c; };
    for (let i = 0; i < 28; i++) {
        const x = 3 + Math.floor(r() * 19), y = 7 + Math.floor(r() * 17);
        if (Math.abs(x - 4) <= 3 && Math.abs(y - 15) <= 3) continue;
        if (x >= 19 && y >= 11 && y <= 19) continue;
        poner(x, y, 'T');
    }
    for (const [x, y] of [[8, 9], [9, 9], [14, 20], [15, 20], [11, 14]]) poner(x, y, 'B');
    for (let x = 24; x <= 42; x += 2) { m[12][x] = 'L'; m[18][x] = 'L'; }
    for (const [x, y] of [[28, 15], [29, 15], [33, 14], [34, 14], [37, 16], [38, 16], [31, 17]]) poner(x, y, 'D');
    for (const [x, y] of [[47, 9], [51, 9], [55, 9], [47, 21], [51, 21], [55, 21], [49, 15], [53, 15]]) { poner(x, y, 'D'); poner(x + 1, y, 'D'); }
    for (const x of [60, 69]) for (const y of [11, 19]) poner(x, y, 'G');
    return m;
}
const solido = (tx, ty) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || SOLIDOS.has(G.mapa[ty][tx]);
function choca(x, y, r) {
    const x0 = Math.floor((x - r) / TS), x1 = Math.floor((x + r) / TS), y0 = Math.floor((y - r) / TS), y1 = Math.floor((y + r) / TS);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
        if (!solido(tx, ty)) continue;
        const cx = Math.max(tx * TS, Math.min(x, tx * TS + TS)), cy = Math.max(ty * TS, Math.min(y, ty * TS + TS));
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) return true;
    }
    return false;
}
function mover(e, dx, dy) {
    if (!choca(e.x + dx, e.y, e.r)) e.x += dx;
    if (!choca(e.x, e.y + dy, e.r)) e.y += dy;
}
function vista(x1, y1, x2, y2, rr = 9) {            // ¿hay línea libre entre dos puntos?
    const d = Math.hypot(x2 - x1, y2 - y1), n = Math.ceil(d / 12);
    for (let i = 1; i < n; i++) { const k = i / n; if (choca(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, rr)) return false; }
    return true;
}
function ruta(x1, y1, x2, y2) {              // camino por las baldosas (A*), con 8 direcciones
    const sx = Math.floor(x1 / TS), sy = Math.floor(y1 / TS);
    let tx = Math.floor(x2 / TS), ty = Math.floor(y2 / TS);
    if (solido(tx, ty)) {
        let best = null, bd = 1e9;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (!solido(tx + dx, ty + dy)) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [tx + dx, ty + dy]; } }
        if (!best) return [];
        [tx, ty] = best;
    }
    const N = MW * MH, g = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), cerrado = new Uint8Array(N);
    const h = (x, y) => Math.hypot(x - tx, y - ty);
    const open = [sy * MW + sx]; g[open[0]] = 0; const f = new Float32Array(N); f[open[0]] = h(sx, sy);
    let it = 0, fin = -1;
    while (open.length && it++ < 2500) {
        let bi = 0; for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
        const cur = open.splice(bi, 1)[0]; if (cerrado[cur]) continue; cerrado[cur] = 1;
        const cx = cur % MW, cy = (cur / MW) | 0;
        if (cx === tx && cy === ty) { fin = cur; break; }
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = cx + dx, ny = cy + dy;
            if (solido(nx, ny)) continue;
            if (dx && dy && (solido(cx + dx, cy) || solido(cx, cy + dy))) continue;
            const ni = ny * MW + nx, ng = g[cur] + (dx && dy ? 1.414 : 1);
            if (ng < g[ni]) { g[ni] = ng; from[ni] = cur; f[ni] = ng + h(nx, ny); open.push(ni); }
        }
    }
    if (fin < 0) return [];
    const out = []; for (let c = fin; c !== -1 && c !== sy * MW + sx; c = from[c]) out.push({ x: (c % MW) * TS + TS / 2, y: ((c / MW) | 0) * TS + TS / 2 });
    return out.reverse();
}

/* ---------- partida ---------- */
function statsMax(P) {
    const it = P.items, h = P.h;
    return {
        hp: Math.round(50 + h.vida * 0.6 + 14 * (P.lvl - 1) + (it.armadura ? it.armadura.val : 0)),
        mana: Math.round(40 + h.mana * 0.6 + 9 * (P.lvl - 1) + (it.amuleto ? it.amuleto.val : 0)),
        dmg: 14 * (1 + 0.18 * (P.lvl - 1)) * (1 + (it.arma ? it.arma.val / 100 : 0)),
    };
}
const xpSig = l => Math.round(40 + 30 * Math.pow(l - 1, 1.35));

function nuevoEnemigo(tipo, tx, ty, extra) {
    const d = TIPOS[tipo];
    return Object.assign({
        tipo, d, x: tx * TS + TS / 2, y: ty * TS + TS / 2, r: d.r, hp: d.hp, maxhp: d.hp, despierto: false, cd: Math.random(), flash: 0,
        stun: 0, lento: 0, path: [], repath: 0, face: -1, fase: Math.random() * 6, muerto: 0, escala: d.escala || 1, estado: 'perseguir',
    }, extra || {});
}
function iniciarFase1(hero) {
    audio();
    const mapa = construirMapa();
    G = {
        mapa, h: hero, t: 0, estado: 'jugando', cam: { x: 0, y: 0 }, mx: 0, my: 0, sosteniendo: false, inv: false, msgs: [], parts: [], proy: [], suelo: [], efectos: [],
        zona: -1, banner: { txt: '', t: 0 }, kills: 0, jefeVisto: false, muerteT: 0, finT: 0, check: { x: 4 * TS, y: 15 * TS },
        P: {
            h: hero, x: 4 * TS, y: 15 * TS, r: 12, face: 1, vel: 175, lvl: 1, xp: 0, oro: 0, pots: { vida: 3, mana: 2 }, items: {},
            cd1: 0, cd2: 0, target: null, path: [], repath: 0, flash: 0, cast: 0, camina: false, hp: 1, mana: 1,
        },
        enemigos: [],
    };
    const P = G.P, S = statsMax(P); P.hp = S.hp; P.mana = S.mana;
    const E = G.enemigos, add = (tipo, x, y, ex) => {
        for (let r = 0; r < 4 && solido(x, y); r++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) if (!solido(x + dx * (r + 1), y + dy * (r + 1))) { x += dx * (r + 1); y += dy * (r + 1); break; }
        E.push(nuevoEnemigo(tipo, x, y, ex));
    };
    // patio
    for (const [x, y] of [[12, 10], [14, 16], [10, 20], [17, 12], [18, 21], [9, 15]]) add('zombi', x, y);
    add('cono', 16, 17); add('cono', 19, 9);
    // pasillo
    for (const [t, x, y] of [['zombi', 26, 14], ['zombi', 27, 16], ['cono', 31, 14], ['corredor', 35, 16], ['corredor', 36, 13], ['lanza', 40, 15], ['cubo', 39, 14], ['zombi', 41, 17], ['cono', 30, 16]]) add(t, x, y);
    // comedor
    for (const [t, x, y] of [['zombi', 46, 12], ['cono', 49, 12], ['corredor', 52, 11], ['cubo', 54, 13], ['lanza', 56, 8], ['lanza', 56, 22], ['zombi', 46, 20], ['cono', 50, 18], ['cubo', 52, 17], ['corredor', 48, 7], ['zombi', 54, 19]]) add(t, x, y);
    // cancha: jefe
    add('jefe', 66, 15, { fasesInv: [0.66, 0.33], especial: 3, vistoCd: 0 });
    for (const [x, y] of [[62, 8], [62, 22], [67, 7], [67, 23]]) add('zombi', x, y);
}

/* ---------- ayudas de combate ---------- */
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function texto(x, y, s, c = '#fff', big = false) { G.parts.push({ k: 'txt', x, y, vy: -38, l: 0.9, s, c, big }); }
function chispas(x, y, c, n = 8, v = 120) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = Math.random() * v; G.parts.push({ k: 'sp', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 0.35 + Math.random() * 0.3, c }); } }
function aviso(s, c = '#ffe9a8') { G.msgs.push({ s, c, t: 3.2 }); if (G.msgs.length > 4) G.msgs.shift(); }
function danar(e, dmg, color, opts = {}) {
    if (e.muerto) return;
    const crit = !opts.sinCrit && Math.random() < 0.1; if (crit) dmg *= 2;
    dmg = Math.round(dmg); e.hp -= dmg; e.flash = 0.12; e.despierto = true;
    texto(e.x, e.y - 36 * e.escala, String(dmg), crit ? '#ffd24a' : '#fff', crit);
    chispas(e.x, e.y - 20, color || '#fff', crit ? 10 : 5);
    if (opts.stun) e.stun = Math.max(e.stun, opts.stun);
    if (opts.lento) e.lento = Math.max(e.lento, opts.lento);
    if (e.hp <= 0) matar(e);
}
function matar(e) {
    e.muerto = 0.01; G.kills++; SFX.morir(); chispas(e.x, e.y - 14, '#8fb36a', 16, 160);
    const P = G.P; ganarXP(e.d.xp);
    const oro = Math.round((3 + Math.random() * 6) * (e.d.boss ? 12 : 1)); G.suelo.push({ k: 'oro', x: e.x + 8, y: e.y + 6, v: oro, l: 60 });
    if (e.d.boss) {
        G.suelo.push({ k: 'item', x: e.x - 30, y: e.y + 20, item: genItem(2), l: 999 }, { k: 'vida', x: e.x + 30, y: e.y + 20, l: 999 });
        G.estado = 'jefe-muerto'; G.finT = 0; aviso('¡El Zombi Mayor cayó!', '#ffd24a'); SFX.nivel();
        for (const o of G.enemigos) if (!o.muerto && !o.d.boss) { o.hp = 0; o.muerto = 0.01; }
        return;
    }
    const r = Math.random();
    if (r < 0.14) G.suelo.push({ k: 'vida', x: e.x - 8, y: e.y + 8, l: 60 });
    else if (r < 0.24) G.suelo.push({ k: 'mana', x: e.x - 8, y: e.y + 8, l: 60 });
    else if (r < 0.31) G.suelo.push({ k: 'item', x: e.x - 8, y: e.y + 8, item: genItem(0), l: 90 });
}
function genItem(bono) {
    const r = Math.random() + bono * 0.18, rar = r > 0.97 ? 2 : r > 0.72 ? 1 : 0, R = RAREZAS[rar];
    const tipo = ['arma', 'armadura', 'amuleto'][Math.floor(Math.random() * 3)], lista = NOMBRES_ITEMS[tipo];
    const base = tipo === 'arma' ? 6 : tipo === 'armadura' ? 10 : 12;
    return { tipo, nombre: lista[Math.floor(Math.random() * lista.length)], rar, val: Math.round(base * R.m * (0.9 + Math.random() * 0.3)) };
}
function ganarXP(n) {
    const P = G.P; P.xp += n;
    while (P.xp >= xpSig(P.lvl)) {
        P.xp -= xpSig(P.lvl); P.lvl++;
        const S = statsMax(P); P.hp = S.hp; P.mana = S.mana;
        aviso('¡Nivel ' + P.lvl + '!  Vida y maná al máximo', '#9ae67a'); SFX.nivel(); chispas(P.x, P.y - 30, '#ffe14d', 24, 200);
        G.efectos.push({ k: 'anillo', x: P.x, y: P.y, r: 10, max: 120, c: '#ffe14d', l: 0.6, t: 0.6 });
    }
}
function recibirDano(d, desde) {
    const P = G.P; if (G.estado === 'muerta' || P.inv > 0) return;
    P.hp -= d; P.flash = 0.15; P.inv = 0.12; SFX.dolor();
    texto(P.x, P.y - 70, '-' + Math.round(d), '#ff6b6b');
    if (desde) { const a = Math.atan2(P.y - desde.y, P.x - desde.x); mover(P, Math.cos(a) * 6, Math.sin(a) * 6); }
    if (P.hp <= 0) { P.hp = 0; G.estado = 'muerta'; G.muerteT = 0; P.target = null; aviso('Caíste...', '#ff6b6b'); }
}

/* ---------- poderes ---------- */
function proyectil(o) { G.proy.push(Object.assign({ l: 1.2, r: 8 }, o)); }
function castPrimario(a) {
    const P = G.P, S = statsMax(P), h = P.h, hielo = h.poder === 'hielo';
    if (P.cd1 > 0) return false;
    const ang = Math.atan2(a.y + 22 - P.y, a.x - P.x), v = hielo ? 520 : 680;
    P.face = Math.cos(ang) >= 0 ? 1 : -1; P.aim = ang; P.cast = 0.22; P.cd1 = hielo ? 0.4 : 0.45;
    proyectil({ x: P.x + Math.cos(ang) * 20, y: P.y + Math.sin(ang) * 20, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, de: 'p', dmg: S.dmg * (hielo ? 1 : 1.15), c: h.color, hielo, l: 0.75 });
    SFX.disparo(); return true;
}
function castSecundario(a) {
    const P = G.P, S = statsMax(P), h = P.h, hielo = h.poder === 'hielo', costo = hielo ? 24 : 20;
    if (P.cd2 > 0 || G.estado !== 'jugando') return;
    if (P.mana < costo) { texto(P.x, P.y - 80, 'sin maná', '#6aa8ff'); return; }
    P.mana -= costo; P.cd2 = hielo ? 3.5 : 2.2; P.cast = 0.3;
    if (hielo) {            // nova: congela todo alrededor
        SFX.nova(); G.efectos.push({ k: 'anillo', x: P.x, y: P.y, r: 10, max: 170, c: h.color, l: 0.45, t: 0.45 });
        for (const e of G.enemigos) if (!e.muerto && e.despierto !== undefined && dist(e, P) < 170 + e.r) danar(e, S.dmg * 1.7, h.color, { stun: 1.4, lento: 3 });
        chispas(P.x, P.y - 10, '#cfeeff', 30, 260);
    } else {                // cadena de rayos
        SFX.rayo();
        const vivos = G.enemigos.filter(e => !e.muerto && dist(e, P) < 380);
        let cur = vivos.sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
        if (!cur) { P.mana += costo; P.cd2 = 0; return; }
        let from = { x: P.x, y: P.y - 30 }; const tocados = new Set();
        for (let i = 0; i < 5 && cur; i++) {
            tocados.add(cur); G.efectos.push({ k: 'rayo', x1: from.x, y1: from.y, x2: cur.x, y2: cur.y - 24, c: h.color, l: 0.3, t: 0.3 });
            danar(cur, S.dmg * 1.5, h.color, { stun: 0.4 });
            from = { x: cur.x, y: cur.y - 24 };
            cur = G.enemigos.filter(e => !e.muerto && !tocados.has(e) && Math.hypot(e.x - from.x, e.y - from.y) < 170).sort((p, q) => dist(p, from) - dist(q, from))[0];
        }
    }
}
function tomarPocion(k) {
    const P = G.P, S = statsMax(P);
    if (G.estado === 'muerta' || P.pots[k] <= 0) return;
    if (k === 'vida' && P.hp >= S.hp) return; if (k === 'mana' && P.mana >= S.mana) return;
    P.pots[k]--; SFX.pocion();
    if (k === 'vida') { P.hp = Math.min(S.hp, P.hp + S.hp * 0.45); chispas(P.x, P.y - 30, '#ff6b6b', 12); texto(P.x, P.y - 74, '+vida', '#ff8a8a'); }
    else { P.mana = Math.min(S.mana, P.mana + S.mana * 0.5); chispas(P.x, P.y - 30, '#6aa8ff', 12); texto(P.x, P.y - 74, '+maná', '#8ab8ff'); }
}

/* ---------- actualizar ---------- */
const TECLAS = {};
function irHacia(e, tx, ty, vel, dt) {
    let px = tx, py = ty;
    if (!vista(e.x, e.y, tx, ty)) {
        e.repath -= dt;
        if (!e.path.length || e.repath <= 0) { e.path = ruta(e.x, e.y, tx, ty); e.repath = 0.6; }
        while (e.path.length > 1 && vista(e.x, e.y, e.path[1].x, e.path[1].y)) e.path.shift();
        if (e.path.length) { px = e.path[0].x; py = e.path[0].y; if (Math.hypot(px - e.x, py - e.y) < 8) e.path.shift(); }
    } else e.path = [];
    const a = Math.atan2(py - e.y, px - e.x), d = Math.min(vel * dt, Math.hypot(px - e.x, py - e.y) + 1);
    mover(e, Math.cos(a) * d, Math.sin(a) * d);
    if (Math.abs(Math.cos(a)) > 0.2) e.face = Math.cos(a) >= 0 ? 1 : -1;
}

function actualizarJugador(dt) {
    const P = G.P, S = statsMax(P);
    P.cd1 = Math.max(0, P.cd1 - dt); P.cd2 = Math.max(0, P.cd2 - dt); P.cast = Math.max(0, P.cast - dt); P.flash = Math.max(0, P.flash - dt); P.inv = Math.max(0, (P.inv || 0) - dt);
    P.mana = Math.min(S.mana, P.mana + dt * (2.2 + P.h.mana * 0.03)); P.hp = Math.min(S.hp, P.hp + dt * 0.4);
    P.camina = false;
    if (G.estado === 'muerta') return;
    // teclado directo
    let dx = (TECLAS.KeyD || TECLAS.ArrowRight ? 1 : 0) - (TECLAS.KeyA || TECLAS.ArrowLeft ? 1 : 0), dy = (TECLAS.KeyS || TECLAS.ArrowDown ? 1 : 0) - (TECLAS.KeyW || TECLAS.ArrowUp ? 1 : 0);
    if (dx || dy) {
        P.target = null; P.path = []; const n = Math.hypot(dx, dy); mover(P, dx / n * P.vel * dt, dy / n * P.vel * dt);
        if (dx) P.face = dx > 0 ? 1 : -1; P.camina = true; return;
    }
    // mantener apretado: seguir al puntero
    if (G.sosteniendo && (!P.target || P.target.tipo === 'ir')) {
        const e = enemigoEn(G.mx, G.my);
        if (e) P.target = { tipo: 'atacar', e };
        else if (!P.target || Math.hypot(P.target.x - G.mx, P.target.y - G.my) > 24) { P.target = { tipo: 'ir', x: G.mx, y: G.my }; P.path = []; }
    }
    const tg = P.target; if (!tg) return;
    if (tg.tipo === 'atacar') {
        if (tg.e.muerto) { P.target = null; return; }
        const d = dist(tg.e, P);
        if (d <= 340 && vista(P.x, P.y, tg.e.x, tg.e.y, 5)) { P.face = tg.e.x >= P.x ? 1 : -1; castPrimario({ x: tg.e.x, y: tg.e.y - 22 }); }
        else { irHacia(P, tg.e.x, tg.e.y, P.vel, dt); P.camina = true; }
    } else {
        if (Math.hypot(tg.x - P.x, tg.y - P.y) < 8) { P.target = null; return; }
        irHacia(P, tg.x, tg.y, P.vel, dt); P.camina = true;
        if (P.path.length === 0 && Math.hypot(tg.x - P.x, tg.y - P.y) < 14) P.target = null;
    }
}
function enemigoEn(x, y) {
    let best = null, bd = 1e9;
    for (const e of G.enemigos) { if (e.muerto) continue; const d = Math.hypot(e.x - x, (e.y - 22 * e.escala) - y); if (d < e.r + 22 * e.escala && d < bd) { bd = d; best = e; } }
    return best;
}

function actualizarEnemigos(dt) {
    const P = G.P;
    for (const e of G.enemigos) {
        if (e.muerto) { e.muerto += dt; continue; }
        e.flash = Math.max(0, e.flash - dt); e.cd -= dt; e.fase += dt;
        if (!e.despierto) { if (dist(e, P) < e.d.aggro && G.estado !== 'muerta') { e.despierto = true; if (e.d.boss && !G.jefeVisto) { G.jefeVisto = true; aviso('¡El ZOMBI MAYOR te bloquea el paso!', '#ff8a6a'); SFX.jefe(); } } else continue; }
        if (e.stun > 0) { e.stun -= dt; continue; }
        if (G.estado === 'muerta') continue;
        const d = dist(e, P), vel = e.d.vel * (e.lento > 0 ? 0.55 : 1); e.lento = Math.max(0, e.lento - dt);
        if (e.d.boss) { jefeIA(e, d, vel, dt); continue; }
        if (e.d.dist) {                         // lanzamacetas: se queda a distancia
            if (d > e.d.rango * 0.85 || !vista(e.x, e.y, P.x, P.y)) irHacia(e, P.x, P.y, vel, dt);
            else if (d < 150) { const a = Math.atan2(e.y - P.y, e.x - P.x); mover(e, Math.cos(a) * vel * dt, Math.sin(a) * vel * dt); }
            if (e.cd <= 0 && d <= e.d.rango && vista(e.x, e.y, P.x, P.y)) {
                e.cd = e.d.cd + Math.random() * 0.6; const a = Math.atan2(P.y - e.y, P.x - e.x); e.face = Math.cos(a) >= 0 ? 1 : -1;
                proyectil({ x: e.x, y: e.y, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270, de: 'e', dmg: e.d.dmg, c: '#b8742a', maceta: true, l: 1.6, r: 9 });
            }
        } else if (d > e.d.rango + e.r + P.r) irHacia(e, P.x, P.y, vel, dt);
        else if (e.cd <= 0) { e.cd = e.d.cd; e.golpe = 0.2; e.face = P.x >= e.x ? 1 : -1; recibirDano(e.d.dmg, e); }
        e.golpe = Math.max(0, (e.golpe || 0) - dt);
        // que no se amontonen
        for (const o of G.enemigos) if (o !== e && !o.muerto) { const dd = dist(e, o); if (dd > 0 && dd < e.r + o.r) { const a = Math.atan2(e.y - o.y, e.x - o.x); mover(e, Math.cos(a) * 40 * dt, Math.sin(a) * 40 * dt); } }
    }
}

function jefeIA(e, d, vel, dt) {
    const P = G.P, S = e.estado;
    e.especial -= dt;
    // invoca ayudantes al bajar de vida
    const pct = e.hp / e.maxhp;
    if (e.fasesInv.length && pct <= e.fasesInv[0]) {
        e.fasesInv.shift(); e.estado = 'rugido'; e.tt = 1.0; SFX.jefe(); aviso('¡El Zombi Mayor llama a sus zombis!', '#ff8a6a');
        for (let i = 0; i < 3; i++) { const a = i * 2.1 + Math.random(); const z = nuevoEnemigo(i === 0 ? 'cono' : 'zombi', 0, 0, { x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, despierto: true }); if (!choca(z.x, z.y, z.r)) G.enemigos.push(z); }
        G.efectos.push({ k: 'anillo', x: e.x, y: e.y, r: 20, max: 180, c: '#ff6a3a', l: 0.7, t: 0.7 });
    }
    if (e.estado === 'rugido') { e.tt -= dt; if (e.tt <= 0) e.estado = 'perseguir'; return; }
    if (e.estado === 'golpe') {            // aplastón: círculo rojo y luego daño
        e.tt -= dt;
        if (e.tt <= 0) {
            e.estado = 'perseguir'; e.especial = 2.6; SFX.jefe(); G.efectos.push({ k: 'anillo', x: e.x, y: e.y, r: 20, max: 130, c: '#ffcf6a', l: 0.4, t: 0.4 });
            chispas(e.x, e.y, '#b8742a', 20, 220); if (dist(e, P) < 130 + P.r) recibirDano(e.d.dmg * 1.6, e);
        }
        return;
    }
    if (e.estado === 'embestida') {
        e.tt -= dt;
        if (e.fasePrep > 0) { e.fasePrep -= dt; return; }
        mover(e, e.dirx * 470 * dt, e.diry * 470 * dt);
        if (!e.golpeo && dist(e, P) < e.r + P.r + 4) { e.golpeo = true; recibirDano(e.d.dmg * 1.4, e); }
        if (e.tt <= 0 || choca(e.x + e.dirx * 20, e.y + e.diry * 20, e.r)) { e.estado = 'perseguir'; e.especial = 2.4; }
        return;
    }
    // perseguir y elegir ataque
    if (e.especial <= 0 && d < 380 && vista(e.x, e.y, P.x, P.y)) {
        if (d < 150) { e.estado = 'golpe'; e.tt = 0.9; e.face = P.x >= e.x ? 1 : -1; }
        else { const a = Math.atan2(P.y - e.y, P.x - e.x); e.estado = 'embestida'; e.tt = 1.25; e.fasePrep = 0.7; e.dirx = Math.cos(a); e.diry = Math.sin(a); e.golpeo = false; e.face = P.x >= e.x ? 1 : -1; }
        return;
    }
    if (d > e.d.rango + e.r + P.r) irHacia(e, P.x, P.y, vel, dt);
    else if (e.cd <= 0) { e.cd = e.d.cd; e.golpe = 0.25; e.face = P.x >= e.x ? 1 : -1; recibirDano(e.d.dmg, e); }
    e.golpe = Math.max(0, (e.golpe || 0) - dt);
}

function actualizarProyectiles(dt) {
    const P = G.P;
    for (const p of G.proy) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt;
        if (Math.random() < 0.7) G.parts.push({ k: 'sp', x: p.x, y: p.y - 26, vx: -p.vx * 0.06, vy: -p.vy * 0.06, l: 0.25, c: p.c });
        if (choca(p.x, p.y, 3)) { p.l = 0; chispas(p.x, p.y, p.c, 6); continue; }
        if (p.de === 'p') {
            for (const e of G.enemigos) if (!e.muerto && Math.hypot(e.x - p.x, e.y - p.y) < e.r + 8 + (e.escala > 1 ? 14 : 0)) {
                danar(e, p.dmg, p.c, p.hielo ? { lento: 2 } : { stun: 0.15 }); p.l = 0; SFX.golpe(); break;
            }
        } else if (Math.hypot(P.x - p.x, P.y - p.y) < P.r + 8) { recibirDano(p.dmg, p); p.l = 0; }
    }
    G.proy = G.proy.filter(p => p.l > 0);
}

function actualizarSuelo(dt) {
    const P = G.P;
    for (const s of G.suelo) {
        s.l -= dt * 0.0; if (G.estado === 'muerta') continue;
        const d = Math.hypot(P.x - s.x, P.y - s.y);
        if (d < 28 || (s.k === 'oro' && d < 70)) {
            if (s.k === 'oro') { P.oro += s.v; texto(s.x, s.y - 20, '+' + s.v + ' oro', '#ffd24a'); SFX.item(); s.hecho = true; }
            else if (s.k === 'vida' || s.k === 'mana') { if (P.pots[s.k] < 9) { P.pots[s.k]++; aviso('Poción de ' + (s.k === 'vida' ? 'vida' : 'maná') + ' (' + P.pots[s.k] + ')', s.k === 'vida' ? '#ff9a9a' : '#9ac2ff'); SFX.item(); s.hecho = true; } }
            else if (s.k === 'item') {
                const it = s.item, mejor = !P.items[it.tipo] || it.val > P.items[it.tipo].val, R = RAREZAS[it.rar];
                const efecto = it.tipo === 'arma' ? '+' + it.val + '% de daño' : it.tipo === 'armadura' ? '+' + it.val + ' de vida' : '+' + it.val + ' de maná';
                aviso((mejor ? '¡Te equipás ' : 'Dejás ') + it.nombre + '! (' + R.n + ') ' + efecto, R.c); SFX.item(); s.hecho = true;
                if (mejor) { P.items[it.tipo] = it; const S = statsMax(P); P.hp = Math.min(S.hp, P.hp + (it.tipo === 'armadura' ? it.val : 0)); }
            }
        }
    }
    G.suelo = G.suelo.filter(s => !s.hecho);
}

function actualizarFase1(dt) {
    if (!G) return;
    dt = Math.min(dt, 0.05); G.t += dt;
    const P = G.P;
    if (G.estado === 'jugando' || G.estado === 'jefe-muerto') {
        actualizarJugador(dt); actualizarEnemigos(dt); actualizarProyectiles(dt); actualizarSuelo(dt);
        if (G.estado === 'jefe-muerto') { G.finT += dt; if (G.finT > 2.5) G.estado = 'victoria'; }
    } else if (G.estado === 'muerta') {
        G.muerteT += dt; actualizarProyectiles(dt);
        if (G.muerteT > 2.2) {                                   // vuelve al último punto seguro
            const S = statsMax(P); P.hp = S.hp; P.mana = S.mana; P.x = G.check.x; P.y = G.check.y; P.oro = Math.floor(P.oro * 0.9); P.target = null; G.estado = 'jugando'; P.inv = 1.5;
            aviso('Volvés al último punto seguro (perdés un poco de oro)', '#d9c9a3');
        }
    }
    // zonas
    const tx = P.x / TS;
    const z = ZONAS.findIndex(q => tx >= q.x0 && tx < q.x1);
    if (z >= 0 && z !== G.zona) {
        G.zona = z; G.banner = { txt: ZONAS[z].n, t: 3 }; if (z > 0) G.check = { x: ZONAS[z].x0 * TS + TS * 2, y: 15 * TS };
    }
    G.banner.t = Math.max(0, G.banner.t - dt);
    for (const m of G.msgs) m.t -= dt; G.msgs = G.msgs.filter(m => m.t > 0);
    for (const p of G.parts) { if (p.k === 'txt') p.y += p.vy * dt; else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.96; p.vy *= 0.96; } p.l -= dt; }
    G.parts = G.parts.filter(p => p.l > 0);
    for (const f of G.efectos) { f.t -= dt; f.l = f.t; if (f.k === 'anillo') f.r = f.max * (1 - Math.max(0, f.t) / (f.l0 || (f.l0 = f.t + dt || 0.5))); }
    G.efectos = G.efectos.filter(f => f.t > 0);
    G.enemigos = G.enemigos.filter(e => !e.muerto || e.muerto < 1.2);
    // cámara
    const cx = P.x - W / 2, cy = P.y - H / 2 + 20;
    G.cam.x += (Math.max(0, Math.min(MW * TS - W, cx)) - G.cam.x) * Math.min(1, dt * 8);
    G.cam.y += (Math.max(0, Math.min(MH * TS - H, cy)) - G.cam.y) * Math.min(1, dt * 8);
    G.mx = G.sx + G.cam.x; G.my = G.sy + G.cam.y;
}

/* =====================================================================
 *  DIBUJO
 * ===================================================================== */
function colorPiso(tx, ty) {
    const z = ZONAS.findIndex(q => tx >= q.x0 && tx < q.x1), par = (tx + ty) % 2;
    if (z === 0) return par ? '#5f7f46' : '#678a4c';                 // patio: pasto
    if (z === 1) return par ? '#b9b3a2' : '#c4beac';                 // pasillo: baldosa
    if (z === 2) return par ? '#a8795a' : '#b38363';   // comedor: madera
    return par ? '#7f5a49' : '#8a6350';                              // cancha: tierra
}
function dibujarMundo() {
    const c0 = Math.max(0, Math.floor(G.cam.x / TS)), c1 = Math.min(MW - 1, Math.ceil((G.cam.x + W) / TS));
    const r0 = Math.max(0, Math.floor(G.cam.y / TS)), r1 = Math.min(MH - 1, Math.ceil((G.cam.y + H) / TS));
    ctx.fillStyle = '#120b09'; ctx.fillRect(G.cam.x, G.cam.y, W, H);
    for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
        if (G.mapa[ty][tx] === '#') continue;
        ctx.fillStyle = colorPiso(tx, ty); ctx.fillRect(tx * TS, ty * TS, TS + 1, TS + 1);
    }
    // sombras de pared sobre el piso
    for (let ty = r0; ty <= r1; ty++) for (let tx = c0; tx <= c1; tx++) {
        if (G.mapa[ty][tx] !== '#' && ty > 0 && G.mapa[ty - 1][tx] === '#') { ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(tx * TS, ty * TS, TS, 12); }
    }
    // marca de la cancha y de la zona del jefe
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3; ctx.strokeRect(60 * TS, 6 * TS, 10 * TS - 8, 19 * TS - 8);
    ctx.beginPath(); ctx.arc(66 * TS, 15 * TS, 90, 0, 6.3); ctx.stroke();
}
function dibujarObjeto(tx, ty, c) {
    const x = tx * TS, y = ty * TS;
    if (c === '#') {                          // pared
        const alta = ty + 1 < MH && G.mapa[ty + 1][tx] !== '#';
        ctx.fillStyle = '#3a2a24'; ctx.fillRect(x, y - 34, TS, TS + 34 - (alta ? 0 : 0));
        ctx.fillStyle = '#5a4238'; ctx.fillRect(x, y - 34, TS, 14);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x, y + TS - 6, TS, 6);
    } else if (c === 'T') {                   // árbol
        ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x + 24, y + 40, 22, 8, 0, 0, 6.3); ctx.fill();
        ctx.fillStyle = '#6a4423'; ctx.fillRect(x + 20, y + 12, 8, 30);
        for (const [dx, dy, r, col] of [[24, -4, 24, '#2f6a33'], [10, 6, 18, '#3a7a3d'], [38, 6, 18, '#3a7a3d'], [24, -14, 16, '#48934a']]) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, 6.3); ctx.fill(); }
    } else if (c === 'B') {                   // banco
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 2, y + 34, TS - 4, 8);
        ctx.fillStyle = '#8a5a30'; ctx.fillRect(x + 2, y + 14, TS - 4, 14); ctx.fillStyle = '#6a4220'; ctx.fillRect(x + 6, y + 28, 6, 12); ctx.fillRect(x + TS - 12, y + 28, 6, 12);
    } else if (c === 'L') {                   // locker
        ctx.fillStyle = '#3d6b8c'; ctx.fillRect(x + 4, y - 28, TS - 8, TS + 28 - 6); ctx.fillStyle = '#2c4f69'; ctx.fillRect(x + TS / 2 - 1, y - 28, 2, TS + 22);
        ctx.fillStyle = '#9ec6e0'; ctx.fillRect(x + 12, y - 10, 4, 10); ctx.fillRect(x + TS - 16, y - 10, 4, 10);
        ctx.fillStyle = '#4e82a6'; ctx.fillRect(x + 4, y - 28, TS - 8, 5);
    } else if (c === 'D') {                   // pupitre / mesa
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(x + 2, y + 34, TS - 4, 8);
        ctx.fillStyle = '#c99a5e'; ctx.fillRect(x + 2, y + 10, TS - 4, 14); ctx.fillStyle = '#a77a44'; ctx.fillRect(x + 2, y + 24, TS - 4, 5);
        ctx.fillStyle = '#6a6a72'; ctx.fillRect(x + 6, y + 29, 4, 12); ctx.fillRect(x + TS - 10, y + 29, 4, 12);
    } else if (c === 'G') {                   // poste de arco
        ctx.fillStyle = '#eee'; ctx.fillRect(x + 20, y - 50, 8, TS + 50); ctx.fillStyle = '#c33'; ctx.fillRect(x + 20, y - 50, 8, 8);
    }
}
function dibujarZombi(e, t) {
    const d = e.d, s = e.escala, k = e.muerto;
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(0, 2, e.r * 1.1, e.r * 0.45, 0, 0, 6.3); ctx.fill();
    if (k) { ctx.globalAlpha = Math.max(0, 1 - k / 1.1); ctx.rotate(0.001); ctx.scale(1, Math.max(0.15, 1 - k * 1.4)); }
    ctx.scale(e.face * s * 1.35, s * 1.35);
    const paso = e.muerto ? 0 : Math.sin(e.fase * (d.vel > 100 ? 14 : 7)) * 3, golpe = (e.golpe || 0) > 0 ? 8 : 0;
    const carga = e.estado === 'golpe' || e.estado === 'embestida' && e.fasePrep > 0;
    // piernas
    ctx.fillStyle = '#3a3a52'; ctx.fillRect(-6, -14, 5, 14 + paso * 0.5); ctx.fillRect(1, -14, 5, 14 - paso * 0.5);
    // cuerpo
    ctx.fillStyle = e.flash > 0 ? '#fff' : d.camisa; ctx.fillRect(-9, -34, 18, 22);
    // brazos estirados (zombi)
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#8fb36a'; ctx.fillRect(4 + golpe * 0.3, -32, 14 + golpe, 5); ctx.fillRect(4, -25, 12 + golpe, 5);
    if (carga) { ctx.fillStyle = '#ff4a3a'; ctx.fillRect(-9, -34, 18, 3); }
    // cabeza
    ctx.fillStyle = e.flash > 0 ? '#fff' : '#9cc477'; ctx.beginPath(); ctx.arc(0, -42, 9, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#1a1a1a'; ctx.fillRect(1, -45, 3, 3); ctx.fillRect(-4, -45, 3, 3); ctx.fillStyle = '#5a2a2a'; ctx.fillRect(-3, -38, 7, 2);
    if (e.tipo === 'cono' || e.tipo === 'jefe') {            // cono de tránsito
        ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(-8, -48); ctx.lineTo(8, -48); ctx.lineTo(2, -66); ctx.lineTo(-2, -66); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.fillRect(-5, -56, 10, 3);
    }
    if (e.tipo === 'cubo') {                                 // balde en la cabeza
        ctx.fillStyle = '#b8b8c0'; ctx.fillRect(-9, -58, 18, 14); ctx.fillStyle = '#8a8a92'; ctx.fillRect(-10, -58, 20, 3);
    }
    if (e.tipo === 'lanza') {                                // maceta en la mano
        ctx.fillStyle = '#b8742a'; ctx.fillRect(12, -42, 10, 9); ctx.fillStyle = '#4a9a3a'; ctx.fillRect(14, -48, 6, 6);
    }
    if (e.tipo === 'corredor') { ctx.fillStyle = '#fff'; ctx.fillRect(-9, -31, 18, 3); }
    if (e.tipo === 'jefe') {                                 // corbata y corona
        ctx.fillStyle = '#d6b640'; ctx.fillRect(-8, -64, 16, 4); ctx.fillStyle = '#c33'; ctx.fillRect(-2, -32, 4, 14);
    }
    ctx.restore();
    // barra de vida
    if (!k && e.hp < e.maxhp && !d.boss) {
        const w = 30 * Math.max(1, s * 0.8), y = e.y - 70 * s - 6;
        ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6); ctx.fillStyle = '#d9453a'; ctx.fillRect(e.x - w / 2, y, w * e.hp / e.maxhp, 4);
    }
    if (e.stun > 0 || e.lento > 0) { ctx.fillStyle = 'rgba(160,230,255,.35)'; ctx.beginPath(); ctx.arc(e.x, e.y - 24 * s, 20 * s, 0, 6.3); ctx.fill(); }
}
function dibujarSuelo(s, t) {
    const b = Math.sin(t * 5 + s.x) * 2;
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 9, 4, 0, 0, 6.3); ctx.fill();
    if (s.k === 'oro') { ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(s.x, s.y - 6 + b, 6, 0, 6.3); ctx.fill(); ctx.strokeStyle = '#a77a1a'; ctx.lineWidth = 2; ctx.stroke(); }
    else if (s.k === 'vida' || s.k === 'mana') {
        const c = s.k === 'vida' ? '#e0453a' : '#3f78e8'; ctx.fillStyle = '#ddd'; ctx.fillRect(s.x - 3, s.y - 20 + b, 6, 6);
        ctx.fillStyle = c; ctx.beginPath(); ctx.arc(s.x, s.y - 8 + b, 8, 0, 6.3); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(s.x - 4, s.y - 12 + b, 3, 4);
    } else if (s.k === 'item') {
        const R = RAREZAS[s.item.rar]; ctx.save(); ctx.shadowColor = R.c; ctx.shadowBlur = 16; ctx.fillStyle = R.c; ctx.fillRect(s.x - 8, s.y - 18 + b, 16, 16); ctx.restore();
        ctx.fillStyle = '#222'; ctx.font = '700 12px ' + SERIF; ctx.textAlign = 'center'; ctx.fillText(s.item.tipo === 'arma' ? '⚔' : s.item.tipo === 'armadura' ? '🛡' : '✦', s.x, s.y - 6 + b);
        text(s.item.nombre, s.x, s.y - 26, 12, R.c, 'center', '700');
    }
}
function dibujarJugador(t) {
    const P = G.P, muerta = G.estado === 'muerta';
    // hacia dónde mira: hacia donde dispara, o hacia donde camina
    let dx = P.x - (P.px ?? P.x), dy = P.y - (P.py ?? P.y); P.px = P.x; P.py = P.y;
    const seMueve = Math.hypot(dx, dy) > 0.3;
    if (P.cast > 0 && P.aim !== undefined) { dx = Math.cos(P.aim); dy = Math.sin(P.aim); }
    if (Math.hypot(dx, dy) > 0.3) P.dir = Math.abs(dx) > Math.abs(dy) * 0.8 ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'front' : 'back');
    P.anda = (P.anda || 0) + ((P.camina && !muerta ? 1 : 0) - (P.anda || 0)) * 0.15;       // arranca y frena suave
    const anda = P.anda, lado = P.dir === 'right' ? 1 : P.dir === 'left' ? -1 : 0;
    const lanza = muerta ? 0 : Math.sin(Math.min(1, P.cast / 0.22) * Math.PI);             // 0..1 durante el hechizo
    const golpe = Math.min(1, P.flash / 0.15);
    const caida = muerta ? Math.min(1, G.muerteT / 0.6) : 0;
    const paso = Math.abs(Math.sin(t * 8.5)) * anda;

    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(P.x, P.y + 2, 24 - paso * 3, 9 - paso, 0, 0, 6.3); ctx.fill();
    // estela: nieve o chispas al caminar
    if (seMueve && Math.random() < 0.55) G.parts.push({ k: 'sp', x: P.x - dx * 6 + (Math.random() - .5) * 30, y: P.y - Math.random() * 34, vx: -dx * 12, vy: P.h.poder === 'hielo' ? 18 : -22, l: 0.55, c: Math.random() < 0.3 ? '#ffffff' : P.h.color });

    const im = P.h.vistas[P.dir || 'front'];
    ctx.save();
    if (golpe > 0 || (P.inv > 0.5 && Math.floor(t * 12) % 2)) ctx.globalAlpha = 0.65;
    if (!im.complete || !im.naturalWidth) { drawHero(P.h, P.x, P.y, t, 0.27, false, { flip: P.face < 0, noAura: true }); ctx.restore(); return; }
    const alto = 118, ancho = im.naturalWidth * alto / im.naturalHeight;
    const ax = P.aim !== undefined ? Math.cos(P.aim) : 0;
    ctx.translate(P.x + ax * lanza * 9 - ax * golpe * 5 + Math.sin(golpe * 25) * golpe * 3, P.y + 6 - paso * 4);
    ctx.rotate(lado * anda * 0.05 + ax * lanza * 0.12 + Math.sin(t * 8.5) * 0.02 * anda);
    const respira = Math.sin(t * 2.2) * 0.012 * (1 - anda);
    ctx.scale((1 - respira * 0.5 + lanza * 0.04) * (1 + caida * 0.35), (1 + respira + paso * 0.025 - lanza * 0.03) * (1 - caida * 0.72));
    // se dibuja en franjas horizontales para que el vestido y el pelo ondeen
    const N = 40, hs = im.naturalHeight / N, hd = alto / N;
    for (let i = 0; i < N; i++) {
        const k = (i + 0.5) / N;                                  // 0 = cabeza, 1 = ruedo
        const falda = Math.max(0, (k - 0.42) / 0.58), pelo = Math.max(0, (0.3 - k) / 0.3);
        let off = Math.sin(t * (2.4 + anda * 6) - k * 7) * falda * (1.3 + anda * 4.5) - lado * falda * falda * anda * 8;
        off += Math.sin(t * (3 + anda * 4) + k * 14) * pelo * (0.5 + anda * 1.2) - lado * pelo * anda * 2.5;
        const ensancha = 1 + falda * (Math.sin(t * 17) * 0.035 * anda + lanza * 0.08);
        ctx.drawImage(im, 0, i * hs, im.naturalWidth, Math.min(hs + 1.5, im.naturalHeight - i * hs), -ancho * ensancha / 2 + off, -alto + i * hd, ancho * ensancha, hd + 0.7);
    }
    ctx.restore();
    // destello en la mano al lanzar
    if (lanza > 0.05) {
        const hx = P.x + Math.cos(P.aim) * 30, hy = P.y - 52 + Math.sin(P.aim) * 18, r = 8 + lanza * 22;
        const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, r); g.addColorStop(0, '#fff'); g.addColorStop(0.35, hexA(P.h.color, 0.85)); g.addColorStop(1, hexA(P.h.color, 0));
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = lanza; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, r, 0, 6.3); ctx.fill(); ctx.restore();
    }
}
function dibujarFase1(dt) {
    const P = G.P, t = G.t;
    ctx.save(); ctx.translate(-Math.round(G.cam.x), -Math.round(G.cam.y));
    dibujarMundo();
    // marca de destino
    if (P.target && P.target.tipo === 'ir') { ctx.strokeStyle = 'rgba(255,240,180,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(P.target.x, P.target.y, 11, 5, 0, 0, 6.3); ctx.stroke(); }
    for (const s of G.suelo) dibujarSuelo(s, t);
    // avisos de ataques del jefe
    for (const e of G.enemigos) if (e.d.boss && !e.muerto) {
        if (e.estado === 'golpe') { ctx.fillStyle = 'rgba(255,60,40,.25)'; ctx.beginPath(); ctx.arc(e.x, e.y, 130, 0, 6.3); ctx.fill(); ctx.strokeStyle = 'rgba(255,90,60,.9)'; ctx.lineWidth = 3; ctx.stroke(); }
        if (e.estado === 'embestida' && e.fasePrep > 0) { ctx.strokeStyle = 'rgba(255,90,60,.8)'; ctx.lineWidth = 26; ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.dirx * 440, e.y + e.diry * 440); ctx.stroke(); ctx.globalAlpha = 1; }
    }
    // objetos y personajes ordenados por profundidad
    const c0 = Math.max(0, Math.floor(G.cam.x / TS) - 1), c1 = Math.min(MW - 1, Math.ceil((G.cam.x + W) / TS) + 1);
    const lista = [];
    for (let ty = Math.max(0, Math.floor(G.cam.y / TS) - 1); ty <= Math.min(MH - 1, Math.ceil((G.cam.y + H) / TS) + 2); ty++)
        for (let tx = c0; tx <= c1; tx++) { const c = G.mapa[ty][tx]; if (c !== '.') lista.push({ y: ty * TS + TS - (c === '#' ? 1 : 0), f: () => dibujarObjeto(tx, ty, c) }); }
    for (const e of G.enemigos) lista.push({ y: e.y, f: () => dibujarZombi(e, t) });
    lista.push({ y: P.y, f: () => dibujarJugador(t) });
    lista.sort((a, b) => a.y - b.y); for (const o of lista) o.f();
    // efectos
    for (const f of G.efectos) {
        if (f.k === 'anillo') { ctx.strokeStyle = f.c; ctx.globalAlpha = Math.max(0, f.t / (f.l0 || 0.5)); ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(f.x, f.y - 10, f.r, f.r * 0.55, 0, 0, 6.3); ctx.stroke(); ctx.fillStyle = f.c; ctx.globalAlpha *= 0.18; ctx.fill(); ctx.globalAlpha = 1; }
        else if (f.k === 'rayo') {
            ctx.strokeStyle = f.c; ctx.lineWidth = 4; ctx.shadowColor = f.c; ctx.shadowBlur = 12; ctx.globalAlpha = Math.min(1, f.t * 5); ctx.beginPath(); ctx.moveTo(f.x1, f.y1);
            const n = 6; for (let i = 1; i < n; i++) { const k = i / n; ctx.lineTo(f.x1 + (f.x2 - f.x1) * k + (Math.random() - .5) * 18, f.y1 + (f.y2 - f.y1) * k + (Math.random() - .5) * 18); }
            ctx.lineTo(f.x2, f.y2); ctx.stroke(); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        }
    }
    // proyectiles
    for (const p of G.proy) {
        if (p.maceta) { ctx.fillStyle = '#b8742a'; ctx.fillRect(p.x - 6, p.y - 32, 12, 10); ctx.fillStyle = '#4a9a3a'; ctx.fillRect(p.x - 4, p.y - 36, 8, 5); continue; }
        ctx.save(); ctx.shadowColor = p.c; ctx.shadowBlur = 14; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p.x, p.y - 26, p.hielo ? 6 : 7, 0, 6.3); ctx.fill(); ctx.fillStyle = p.c; ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(p.x, p.y - 26, 10, 0, 6.3); ctx.fill(); ctx.restore();
    }
    for (const p of G.parts) {
        if (p.k === 'txt') { ctx.globalAlpha = Math.min(1, p.l * 2); text(p.s, p.x, p.y, p.big ? 22 : 15, p.c, 'center'); ctx.globalAlpha = 1; }
        else { ctx.globalAlpha = Math.min(1, p.l * 3); ctx.fillStyle = p.c; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); ctx.globalAlpha = 1; }
    }
    ctx.restore();
    ctx.save(); vignette(); ctx.restore();
    dibujarHUD();
}
function orbe(x, y, r, v, col, col2, etq) {
    ctx.save(); ctx.fillStyle = '#0a0405'; ctx.beginPath(); ctx.arc(x, y, r + 4, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.clip();
    ctx.fillStyle = '#1a0a0c'; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    const g = ctx.createLinearGradient(0, y - r, 0, y + r); g.addColorStop(0, col); g.addColorStop(1, col2);
    ctx.fillStyle = g; ctx.fillRect(x - r, y + r - 2 * r * Math.max(0, Math.min(1, v)), r * 2, 2 * r);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.4, r * 0.4, r * 0.25, -0.6, 0, 6.3); ctx.fill();
    ctx.restore(); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 6.3); ctx.stroke();
    text(etq, x, y + 4, 12, '#fff', 'center', '700');
}
function dibujarHUD() {
    const P = G.P, S = statsMax(P), h = P.h;
    // panel inferior
    ctx.fillStyle = 'rgba(10,5,4,.88)'; ctx.fillRect(0, H - 62, W, 62); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H - 62); ctx.lineTo(W, H - 62); ctx.stroke();
    orbe(58, H - 40, 40, P.hp / S.hp, '#ff5a4a', '#7a1010', Math.ceil(P.hp) + '/' + S.hp);
    orbe(W - 58, H - 40, 40, P.mana / S.mana, '#5a8aff', '#10307a', Math.floor(P.mana) + '/' + S.mana);
    // experiencia
    const need = xpSig(P.lvl); ctx.fillStyle = '#000'; ctx.fillRect(120, H - 12, W - 240, 7); ctx.fillStyle = '#c9a63a'; ctx.fillRect(120, H - 12, (W - 240) * P.xp / need, 7); ctx.strokeStyle = 'rgba(232,200,114,.6)'; ctx.lineWidth = 1; ctx.strokeRect(120.5, H - 11.5, W - 241, 6);
    text(h.name + ' · Nivel ' + P.lvl, W / 2, H - 22, 14, GOLD, 'center');
    // habilidades y pociones como botones (sirven también para tocar con el dedo)
    const bx = 150, by = H - 54;
    habBtn('hab1', bx, by, h.habilidades[0], 'clic', 1 - P.cd1 / 0.45, () => { const e = G.enemigos.filter(o => !o.muerto).sort((a, b) => dist(a, G.P) - dist(b, G.P))[0]; if (e) G.P.target = { tipo: 'atacar', e }; });
    habBtn('hab2', bx + 66, by, h.habilidades[1], 'espacio', P.cd2 > 0 ? 1 - P.cd2 / (h.poder === 'hielo' ? 3.5 : 2.2) : (P.mana >= (h.poder === 'hielo' ? 24 : 20) ? 1 : 0.15), () => { castSecundario({ x: G.mx, y: G.my }); });
    habBtn('pv', W - 230, by, 'Poción de vida', '1  ×' + P.pots.vida, 1, () => tomarPocion('vida'), '#e0453a');
    habBtn('pm', W - 164, by, 'Poción de maná', '2  ×' + P.pots.mana, 1, () => tomarPocion('mana'), '#3f78e8');
    text('Oro: ' + P.oro, 560, H - 40, 14, '#ffd24a', 'left');
    // jefe
    const j = G.enemigos.find(e => e.d.boss && !e.muerto && e.despierto);
    if (j) {
        const w = 520, x = (W - w) / 2, y = 22; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.fillRect(x - 3, y - 3, w + 6, 22);
        ctx.fillStyle = '#8a1a14'; ctx.fillRect(x, y, w * j.hp / j.maxhp, 16); ctx.strokeStyle = GOLD; ctx.lineWidth = 2; ctx.strokeRect(x - 2.5, y - 2.5, w + 5, 21);
        text('ZOMBI MAYOR', W / 2, y + 13, 13, '#fff', 'center', '700', false);
    }
    // zona
    if (G.banner.t > 0) { ctx.globalAlpha = Math.min(1, G.banner.t); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 8; text(G.banner.txt, W / 2, 120, 34, GOLD, 'center'); ctx.restore(); ctx.globalAlpha = 1; }
    // mensajes
    G.msgs.forEach((m, i) => { ctx.globalAlpha = Math.min(1, m.t); text(m.s, W / 2, H - 82 - i * 20, 14, m.c, 'center', '700'); ctx.globalAlpha = 1; });
    // salir
    button('✕ SALIR', W - 100, 6, 92, 28, () => { scene = 'story'; G = null; });
    // final
    if (G.estado === 'muerta') { ctx.fillStyle = 'rgba(60,0,0,' + Math.min(0.6, G.muerteT * 0.4) + ')'; ctx.fillRect(0, 0, W, H - 62); text('CAÍSTE', W / 2, 250, 54, '#d9453a', 'center'); }
    if (G.estado === 'jefe-muerto') text('¡VICTORIA!', W / 2, 250, 54, GOLD, 'center');
    if (G.estado === 'victoria') {
        ctx.fillStyle = 'rgba(0,0,0,.78)'; ctx.fillRect(0, 0, W, H);
        text('¡FASE 1 COMPLETA!', W / 2, 150, 46, GOLD, 'center');
        text('La Escuela quedó libre de zombis.', W / 2, 192, 18, '#e6dcc4', 'center', '400', false);
        text('Nivel ' + P.lvl + '  ·  ' + G.kills + ' zombis vencidos  ·  ' + P.oro + ' de oro', W / 2, 228, 17, '#d9c9a3', 'center', '400', false);
        text('Lo próximo: La Barda...', W / 2, 284, 17, '#d98a6a', 'center', '400', false);
        button('VOLVER A LA HISTORIA', W / 2 - 130, 330, 260, 46, () => { scene = 'story'; G = null; }, true);
        button('JUGAR DE NUEVO', W / 2 - 130, 388, 260, 40, () => iniciarFase1(P.h));
    }
}
function habBtn(id, x, y, nombre, tecla, listo, onClick, col = '#c9a63a') {
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(x, y, 58, 46);
    ctx.fillStyle = col; ctx.globalAlpha = 0.25 + 0.5 * Math.max(0, Math.min(1, listo)); ctx.fillRect(x, y + 46 * (1 - Math.max(0, Math.min(1, listo))), 58, 46 * Math.max(0, Math.min(1, listo))); ctx.globalAlpha = 1;
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.strokeRect(x + 0.5, y + 0.5, 57, 45);
    const parts = wrap(nombre, 54, 10); parts.slice(0, 2).forEach((l, i) => text(l, x + 29, y + 17 + i * 11, 10, '#fff', 'center', '700', false));
    text(tecla, x + 29, y + 42, 10, '#e8d9a8', 'center', '400', false);
    btns.push({ label: id, x, y, w: 58, h: 46, onClick, hud: true });
}

/* =====================================================================
 *  ENTRADA
 * ===================================================================== */
function ponerPuntero(p) { if (G) { G.sx = p.x; G.sy = p.y; G.mx = p.x + G.cam.x; G.my = p.y + G.cam.y; } }
function clicFase1(p, derecho) {
    if (!G || G.estado !== 'jugando') return;
    audio(); ponerPuntero(p);
    if (derecho) { castSecundario({ x: G.mx, y: G.my }); return; }
    const e = enemigoEn(G.mx, G.my), P = G.P;
    if (e) P.target = { tipo: 'atacar', e }; else { P.target = { tipo: 'ir', x: G.mx, y: G.my }; P.path = []; }
    G.sosteniendo = true;
}
function sueltaFase1() { if (G) G.sosteniendo = false; }
function teclaFase1(e, abajo) {
    TECLAS[e.code] = abajo;
    if (!G || !abajo) return;
    audio();
    if (e.code === 'Digit1') tomarPocion('vida'); if (e.code === 'Digit2') tomarPocion('mana');
    if (e.code === 'Space') { e.preventDefault(); castSecundario({ x: G.mx, y: G.my }); }
    if (e.code === 'Escape') { scene = 'story'; G = null; }
}
