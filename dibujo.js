'use strict';
/* Todo el dibujo: fondo de cueva, fogata y personajes. Se dibuja en 960x540 sobre un canvas de 1920x1080 (nítido). */
const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
ctx.scale(2, 2);
const W = 960, H = 540;

/* ---------- fotos ---------- */
for (const h of HEROES) {
    h.ok = false; h.headC = null;
    h.img = new Image();
    h.img.onload = () => { h.ok = true; h.headC = null; };
    h.img.src = h.foto;
    // vistas de cuerpo entero para el juego: caras/sprite-<id>-<vista>.png
    h.vistas = {};
    for (const v of ['front', 'back', 'left', 'right']) { h.vistas[v] = new Image(); h.vistas[v].src = 'caras/sprite-' + h.id + '-' + v + '.png'; }
}
const hexA = (hex, a) => {
    const n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
};

/* La cabeza: el óvalo de la foto (cara + pelo real) con el borde difuminado, armado una sola vez */
function makeHead(h) {
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'), r = h.cabeza, im = h.img;
    const rxp = r.rx * im.width, ryp = r.ry * im.height, cxp = r.cx * im.width, cyp = r.cy * im.height;
    const FX = 108, FY = FX * ryp / rxp;
    g.translate(S / 2, S / 2);
    g.filter = 'brightness(' + (h.brillo || 1) + ') contrast(1.05) saturate(1.1)';
    g.save(); g.scale(FX / rxp, FY / ryp); g.drawImage(im, -cxp, -cyp); g.restore();
    g.filter = 'none'; g.globalCompositeOperation = 'destination-in';
    g.scale(FX, FY);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.72, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(-1.3, -1.3, 2.6, 2.6);
    return c;
}
function headOf(h) { if (!h.ok) return null; return h.headC || (h.headC = makeHead(h)); }

/* ---------- fondo: cueva con piso de piedra ---------- */
let seedBg = 11;
const rnd = () => (seedBg = (seedBg * 16807) % 2147483647) / 2147483647;
const BG = { stal: [], cracks: [], rocks: [] };
(() => {
    for (let x = -20; x < W + 40; x += 38 + rnd() * 30) BG.stal.push({ x, h: 40 + rnd() * 110, w: 22 + rnd() * 26 });
    for (let i = 0; i < 26; i++) { const a = rnd() * 6.28, d = 60 + rnd() * 400; BG.cracks.push({ x: 480 + Math.cos(a) * d * 1.2, y: 470 + Math.sin(a) * d * 0.2, l: 20 + rnd() * 50, a: rnd() * 3 }); }
    for (let i = 0; i < 12; i++) BG.rocks.push({ x: 40 + rnd() * 880, y: 440 + rnd() * 80, r: 5 + rnd() * 14 });
})();

function drawBackground() {
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0d0807'); g.addColorStop(0.55, '#1a100b'); g.addColorStop(1, '#070403');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // estalactitas
    ctx.fillStyle = '#050303';
    for (const s of BG.stal) { ctx.beginPath(); ctx.moveTo(s.x - s.w / 2, -2); ctx.lineTo(s.x, s.h); ctx.lineTo(s.x + s.w / 2, -2); ctx.fill(); }
    // piso
    g = ctx.createRadialGradient(480, 470, 20, 480, 470, 520);
    g.addColorStop(0, '#4a3524'); g.addColorStop(0.5, '#241711'); g.addColorStop(1, '#080504');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(480, 470, 560, 120, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 1.5;
    for (const c of BG.cracks) { ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x + Math.cos(c.a) * c.l, c.y + Math.sin(c.a) * c.l * 0.3); ctx.stroke(); }
    for (const r of BG.rocks) { ctx.fillStyle = '#17100c'; ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r * 1.3, r.r * 0.7, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(255,170,90,.07)'; ctx.beginPath(); ctx.ellipse(r.x, r.y - 1, r.r * 1.1, r.r * 0.4, 0, 0, 7); ctx.fill(); }
}

function vignette() {
    const g = ctx.createRadialGradient(480, 270, 180, 480, 270, 620);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/* ---------- la fogata ---------- */
const embers = [];
function flame(x, y, w, h, t, seed, cols) {
    const sway = Math.sin(t * 6 + seed) * w * 0.18, hh = h * (0.82 + 0.18 * Math.sin(t * 9 + seed * 2));
    const g = ctx.createLinearGradient(0, y, 0, y - hh);
    g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, cols[2]);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - w / 2, y);
    ctx.bezierCurveTo(x - w * 0.65, y - hh * 0.4, x - w * 0.2 + sway, y - hh * 0.7, x + sway, y - hh);
    ctx.bezierCurveTo(x + w * 0.2 + sway, y - hh * 0.7, x + w * 0.65, y - hh * 0.4, x + w / 2, y);
    ctx.closePath(); ctx.fill();
}
function drawFire(x, y, t, dt) {
    const fl = 0.85 + 0.15 * Math.sin(t * 11) + 0.08 * Math.sin(t * 23);
    ctx.save(); ctx.translate(x, y); ctx.scale(1.3, 1.3); ctx.translate(-x, -y);      // la fogata, un poco más grande
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    let g = ctx.createRadialGradient(x, y - 20, 4, x, y - 20, 330 * fl); g.addColorStop(0, 'rgba(255,150,50,.42)'); g.addColorStop(0.4, 'rgba(255,90,20,.16)'); g.addColorStop(1, 'rgba(255,60,10,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 340, y - 340, 680, 420);
    ctx.restore();
    // troncos
    ctx.fillStyle = '#2a170d';
    for (const [a, l] of [[-0.35, 62], [0.3, 66], [0.02, 58]]) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillRect(-l / 2, -6, l, 13); ctx.restore(); }
    ctx.fillStyle = '#ff5a1a'; ctx.globalAlpha = 0.5 * fl; ctx.beginPath(); ctx.ellipse(x, y + 2, 40, 7, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    // llamas
    flame(x - 18, y, 26, 60, t, 1, ['#c1280a', '#ff6a1a', 'rgba(255,170,40,0)']);
    flame(x + 18, y, 26, 56, t, 2, ['#c1280a', '#ff6a1a', 'rgba(255,170,40,0)']);
    flame(x, y, 40, 86, t, 3, ['#d9380d', '#ff8a1f', 'rgba(255,200,60,0)']);
    flame(x - 5, y, 22, 58, t, 4, ['#ff9d1f', '#ffd24a', 'rgba(255,240,150,0)']);
    flame(x + 6, y, 16, 40, t, 5, ['#ffd24a', '#fff2a8', 'rgba(255,255,255,0)']);
    // brasas
    if (Math.random() < 0.5) embers.push({ x: x + (Math.random() - 0.5) * 36, y: y - 20, vx: (Math.random() - 0.5) * 18, vy: -(30 + Math.random() * 50), l: 1.4 + Math.random() });
    for (const e of embers) { e.x += e.vx * dt; e.y += e.vy * dt; e.vx += (Math.random() - 0.5) * 30 * dt; e.l -= dt; }
    while (embers.length && embers[0].l <= 0) embers.shift();
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const e of embers) { ctx.fillStyle = 'rgba(255,' + (120 + (e.l * 60 | 0)) + ',40,' + Math.min(1, e.l) + ')'; ctx.beginPath(); ctx.arc(e.x, e.y, 1.6, 0, 7); ctx.fill(); }
    ctx.restore();
    ctx.restore();
}

/* ---------- los personajes ---------- */
/* opts (para dibujarla dentro del juego): flip = mirar a la izquierda, noAura, bob = rebote al caminar (px), cast = brazo levantado */
function drawHero(h, x, y, t, sc, sel, opts = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(opts.flip ? -sc : sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.ellipse(0, 2, 50, 11, 0, 0, 7); ctx.fill();
    if (sel) {   // aro de luz en el piso
        ctx.strokeStyle = hexA(h.color, 0.85); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(0, 2, 62, 14, 0, 0, 7); ctx.stroke();
        ctx.strokeStyle = hexA(h.color, 0.3); ctx.lineWidth = 7; ctx.beginPath(); ctx.ellipse(0, 2, 62, 14, 0, 0, 7); ctx.stroke();
    }
    const pulse = 0.8 + 0.2 * Math.sin(t * 3 + x);
    const ag = ctx.createRadialGradient(0, -110, 10, 0, -110, 150);
    ag.addColorStop(0, hexA(h.color, (sel ? 0.34 : 0.16) * pulse)); ag.addColorStop(1, hexA(h.color, 0));
    if (!opts.noAura) { ctx.fillStyle = ag; ctx.fillRect(-160, -270, 320, 300); }
    ctx.translate(0, opts.bob !== undefined ? -Math.abs(Math.sin(t * 11)) * opts.bob : Math.sin(t * 2 + x * 0.1) * 1.6);

    const tez = h.tez || '#b57d57';
    // bastón (detrás de la mano)
    if (h.arma === 'baston') {
        const sg = ctx.createLinearGradient(44, 0, 54, 0); sg.addColorStop(0, '#6b5238'); sg.addColorStop(1, '#a58a5e');
        ctx.strokeStyle = sg; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(46, -4); ctx.lineTo(52, -186); ctx.stroke();
        const cy = -206, glow = ctx.createRadialGradient(52, cy, 2, 52, cy, 34);
        glow.addColorStop(0, hexA(h.color, 0.9 * pulse)); glow.addColorStop(1, hexA(h.color, 0));
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(52, cy, 34, 0, 7); ctx.fill();
        ctx.fillStyle = '#e9fbff'; ctx.strokeStyle = h.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(52, cy - 22); ctx.lineTo(61, cy); ctx.lineTo(52, cy + 20); ctx.lineTo(43, cy); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // vestido
    const dg = ctx.createLinearGradient(0, -114, 0, -4); dg.addColorStop(0, h.vestido[0]); dg.addColorStop(1, h.vestido[1]);
    ctx.fillStyle = dg; ctx.beginPath();
    ctx.moveTo(-15, -114); ctx.quadraticCurveTo(-36, -110, -36, -92); ctx.lineTo(-21, -72);
    ctx.quadraticCurveTo(-36, -40, -52, -6); ctx.lineTo(52, -6);
    ctx.quadraticCurveTo(36, -40, 21, -72); ctx.lineTo(36, -92); ctx.quadraticCurveTo(36, -110, 15, -114); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = 1.5;
    for (const fx of [-34, -20, -8, 6, 20, 34]) { ctx.beginPath(); ctx.moveTo(fx * 0.4, -70); ctx.quadraticCurveTo(fx * 0.9, -40, fx * 1.4, -8); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(255,255,255,.16)'; ctx.lineWidth = 2;
    for (const fx of [-27, 13]) { ctx.beginPath(); ctx.moveTo(fx * 0.4, -70); ctx.quadraticCurveTo(fx * 0.9, -40, fx * 1.4, -8); ctx.stroke(); }
    // adornos: dobladillo, escote, cinturón
    ctx.strokeStyle = h.borde; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-51, -8); ctx.lineTo(51, -8); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -114); ctx.lineTo(0, -92); ctx.lineTo(14, -114); ctx.stroke();
    ctx.fillStyle = h.borde; ctx.fillRect(-22, -77, 44, 7);
    const gem = ctx.createRadialGradient(0, -73, 1, 0, -73, 11); gem.addColorStop(0, '#fff'); gem.addColorStop(0.4, h.color); gem.addColorStop(1, hexA(h.color, 0));
    ctx.fillStyle = gem; ctx.beginPath(); ctx.arc(0, -73, 11, 0, 7); ctx.fill();
    // copos / runas en la falda
    ctx.strokeStyle = hexA(h.borde, 0.55); ctx.lineWidth = 1.4;
    for (const [sx, sy] of [[-24, -40], [22, -30], [0, -22], [-6, -52]]) { for (let a = 0; a < 3; a++) { const an = a * 1.047; ctx.beginPath(); ctx.moveTo(sx - Math.cos(an) * 5, sy - Math.sin(an) * 5); ctx.lineTo(sx + Math.cos(an) * 5, sy + Math.sin(an) * 5); ctx.stroke(); } }
    // botas
    ctx.fillStyle = '#1c1a26'; ctx.beginPath(); ctx.ellipse(-16, -4, 14, 6, 0, 0, 7); ctx.ellipse(16, -4, 14, 6, 0, 0, 7); ctx.fill();
    // brazos
    ctx.lineCap = 'round'; ctx.strokeStyle = h.vestido[0]; ctx.lineWidth = 15;
    const arm = (x1, y1, x2, y2) => { ctx.strokeStyle = h.vestido[0]; ctx.lineWidth = 15; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = h.borde; ctx.lineWidth = 3; ctx.beginPath(); const mx = x1 + (x2 - x1) * 0.78, my = y1 + (y2 - y1) * 0.78; ctx.moveTo(mx - 6, my - 4); ctx.lineTo(mx + 6, my + 4); ctx.stroke(); ctx.fillStyle = tez; ctx.beginPath(); ctx.arc(x2 + (x2 - x1) * 0.12, y2 + (y2 - y1) * 0.12, 6.5, 0, 7); ctx.fill(); };
    if (h.arma === 'baston') {
        arm(-33, -98, -48, -50);
        arm(33, -98, 49, -68);
    } else {
        arm(-33, -98, -62, -88);
        arm(33, -98, 62, -88);
        // esferas de energía que giran alrededor
        for (let i = 0; i < 3; i++) {
            const a = t * 2.2 + i * 2.094, ox = Math.cos(a) * 82, oy = -118 + Math.sin(a) * 18 - 10, depth = Math.sin(a);
            const og = ctx.createRadialGradient(ox, oy, 1, ox, oy, 15 + depth * 3);
            og.addColorStop(0, '#fff'); og.addColorStop(0.35, h.color); og.addColorStop(1, hexA(h.color, 0));
            ctx.fillStyle = og; ctx.beginPath(); ctx.arc(ox, oy, 15 + depth * 3, 0, 7); ctx.fill();
        }
        // rayito entre las manos
        ctx.strokeStyle = hexA('#ffffff', 0.8); ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-64, -90);
        for (let i = 1; i < 8; i++) ctx.lineTo(-64 + i * 18.3, -90 + Math.sin(t * 40 + i * 5) * 9 * (i % 7 ? 1 : 0));
        ctx.stroke();
    }
    // cuello de piel (como en su foto)
    if (h.piel) {
        ctx.fillStyle = '#aab2c4';
        for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(i * 7, -106 + Math.abs(i) * 2.2, 8, 0, 7); ctx.fill(); }
        ctx.fillStyle = '#d6dbe7';
        for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.arc(i * 7, -109 + Math.abs(i) * 2.2, 6.2, 0, 7); ctx.fill(); }
        ctx.strokeStyle = '#b9c0d0'; ctx.lineWidth = 6; ctx.lineCap = 'round';
        for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 16, -98); ctx.quadraticCurveTo(sx * 24, -50, sx * 40, -10); ctx.stroke(); }
    }
    // cabeza
    const hd = headOf(h);
    if (hd) ctx.drawImage(hd, -46, -194, 92, 92);
    else { ctx.fillStyle = '#2b1a12'; ctx.beginPath(); ctx.arc(0, -146, 38, 0, 7); ctx.fill(); ctx.fillStyle = tez; ctx.beginPath(); ctx.arc(0, -142, 28, 0, 7); ctx.fill(); }
    ctx.restore();
}

/* lugar reservado: silueta con signo de pregunta */
function drawLocked(x, y, t, sc) {
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.ellipse(0, 2, 46, 10, 0, 0, 7); ctx.fill();
    ctx.translate(0, Math.sin(t * 1.6 + x) * 1.4);
    ctx.fillStyle = '#0b0807'; ctx.strokeStyle = 'rgba(255,220,170,.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-16, -112); ctx.quadraticCurveTo(-38, -104, -36, -80); ctx.lineTo(-52, -6); ctx.lineTo(52, -6); ctx.lineTo(36, -80); ctx.quadraticCurveTo(38, -104, 16, -112); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -146, 34, 0, 7); ctx.fill(); ctx.stroke();
    ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,220,150,' + (0.45 + 0.25 * Math.sin(t * 2.4 + x)) + ')'; ctx.fillText('?', 0, -146);
    ctx.restore();
}
