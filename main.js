'use strict';
/* Pantallas: elegir personaje junto a la fogata → historia del Acto I → fase 1 (en construcción). */
let scene = 'select', sel = 0, hover = null, t = 0, last = performance.now(), btns = [];

const GOLD = '#e8c872', SERIF = 'Georgia, "Times New Roman", serif';
function text(s, x, y, size, color = '#fff', align = 'left', weight = '700', stroke = true) {
    ctx.font = weight + ' ' + size + 'px ' + SERIF; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    if (stroke) { ctx.lineWidth = Math.max(3, size / 5); ctx.strokeStyle = 'rgba(0,0,0,.85)'; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = color; ctx.fillText(s, x, y);
}
function wrap(s, maxW, size, weight = '400') {
    ctx.font = weight + ' ' + size + 'px ' + SERIF;
    const out = []; let line = '';
    for (const w of s.split(' ')) { const test = line ? line + ' ' + w : w; if (ctx.measureText(test).width > maxW && line) { out.push(line); line = w; } else line = test; }
    if (line) out.push(line); return out;
}
function button(label, x, y, w, h, onClick, big) {
    const hot = hover && hover.btn === label;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, hot ? '#7a2a14' : '#4a1a0c'); g.addColorStop(1, hot ? '#3d120a' : '#240b06');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = hot ? '#ffe9a8' : GOLD; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.strokeStyle = 'rgba(232,200,114,.35)'; ctx.lineWidth = 1; ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
    text(label, x + w / 2, y + h / 2 + (big ? 7 : 5), big ? 20 : 15, hot ? '#fff6d6' : GOLD, 'center', '700', false);
    btns.push({ label, x, y, w, h, onClick });
}
function bar(label, v, x, y, w, color) {
    text(label, x, y + 9, 12, '#d9c9a3', 'left', '400', false);
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x + 62, y, w, 11);
    const g = ctx.createLinearGradient(x + 62, 0, x + 62 + w, 0); g.addColorStop(0, hexA(color, 0.55)); g.addColorStop(1, color);
    ctx.fillStyle = g; ctx.fillRect(x + 62, y, w * v / 100, 11);
    ctx.strokeStyle = 'rgba(232,200,114,.5)'; ctx.lineWidth = 1; ctx.strokeRect(x + 62, y, w, 11);
}

/* ---------- elegir personaje ---------- */
function slotList() {          // cartas: bloqueada · heroína · heroína · bloqueada
    const out = [], y = 146, h = 310;
    out.push({ k: 'lock', x: 34, y: y + 24, w: 168, h: h - 48 });
    HEROES.forEach((_, i) => out.push({ k: 'hero', i, x: 222 + i * 266, y, w: 250, h }));
    out.push({ k: 'lock', x: 758, y: y + 24, w: 168, h: h - 48 });
    return out;
}
function drawCard(s, on, hov) {
    const hr = HEROES[s.i], grow = on ? 5 : hov ? 3 : 0;
    const x = s.x - grow, y = s.y - grow, w = s.w + grow * 2, h = s.h + grow * 2;
    ctx.save();
    if (on) { ctx.shadowColor = hr.color; ctx.shadowBlur = 34 + Math.sin(t * 3) * 10; }
    ctx.fillStyle = '#0b0807'; ctx.fillRect(x, y, w, h); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (hr.ok) {                          // la ilustración entera, llenando la carta, con un leve movimiento
        const im = hr.img, z = Math.max(w / im.width, h / im.height) * (on ? 1.04 + Math.sin(t * 0.7) * 0.025 : 1);
        ctx.filter = on ? 'none' : 'brightness(' + (hov ? 0.8 : 0.5) + ') saturate(0.7)';
        ctx.drawImage(im, x + (w - im.width * z) / 2, y + (h - im.height * z) * 0.15, im.width * z, im.height * z);
        ctx.filter = 'none';
    }
    if (on) for (let i = 0; i < 26; i++) {      // chispas del poder
        const k = (t * (0.12 + (i % 5) * 0.025) + i * 0.137) % 1;
        const px = x + ((i * 97) % 100) / 100 * w + Math.sin(t * 1.5 + i) * 8, py = y + h - k * h;
        ctx.globalAlpha = Math.sin(k * Math.PI) * 0.9; ctx.fillStyle = i % 3 ? hr.color : '#fff';
        ctx.beginPath(); ctx.arc(px, py, 1 + (i % 3), 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const g = ctx.createLinearGradient(0, y + h - 90, 0, y + h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.92)');
    ctx.fillStyle = g; ctx.fillRect(x, y + h - 90, w, 90);
    ctx.restore();
    ctx.strokeStyle = on ? GOLD : '#6b5a38'; ctx.lineWidth = on ? 3 : 1.5; ctx.strokeRect(x, y, w, h);
    ctx.strokeStyle = on ? 'rgba(232,200,114,.45)' : 'rgba(232,200,114,.15)'; ctx.lineWidth = 1; ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
    text(hr.name, x + w / 2, y + h - 32, 24, on ? GOLD : '#b9a98a', 'center');
    text(hr.clase, x + w / 2, y + h - 13, 13, hr.color, 'center', '400', false);
}
function drawSelect(dt) {
    drawBackground(); vignette();
    for (const s of slotList()) {
        if (s.k === 'hero') drawCard(s, s.i === sel, hover && hover.hero === s.i);
        else {
            ctx.fillStyle = 'rgba(8,5,4,.75)'; ctx.fillRect(s.x, s.y, s.w, s.h); ctx.strokeStyle = '#4a3f2c'; ctx.lineWidth = 1.5; ctx.strokeRect(s.x, s.y, s.w, s.h);
            text('?', s.x + s.w / 2, s.y + s.h / 2 + 14, 54, '#5c503a', 'center');
            text('PRÓXIMAMENTE', s.x + s.w / 2, s.y + s.h - 18, 12, '#6e6354', 'center', '400');
        }
    }

    // título
    ctx.save(); ctx.shadowColor = 'rgba(255,120,30,.6)'; ctx.shadowBlur = 18;
    text('MENA QUEST', 480, 66, 52, GOLD, 'center'); ctx.restore();
    text('Acto I · El rescate de papá', 480, 96, 18, '#d9c9a3', 'center', '400');
    text('Elegí a tu heroína', 480, 125, 14, '#a99a7c', 'center', '400', false);

    // panel inferior con los datos de la elegida
    const h = HEROES[sel];
    ctx.fillStyle = 'rgba(8,4,3,.84)'; ctx.fillRect(20, 468, 920, 62);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.5; ctx.strokeRect(20.5, 468.5, 919, 61);
    text(h.name, 40, 495, 22, GOLD); text(h.clase, 40, 518, 14, h.color, 'left', '400', false);
    wrap(h.desc, 330, 12).slice(0, 3).forEach((l, i) => text(l, 250, 489 + i * 15, 12, '#d9cdb0', 'left', '400', false));
    bar('Vida', h.vida, 600, 478, 120, '#d9453a'); bar('Maná', h.mana, 600, 494, 120, '#4a7fe0'); bar('Rapidez', h.rapidez, 600, 510, 120, '#6ec86a');
    button('COMENZAR', 790, 478, 140, 42, () => { scene = 'story'; }, true);
}

/* ---------- la historia ---------- */
function drawStory(dt) {
    let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1a0f0a'); g.addColorStop(1, '#0a0605'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    drawFire(150, 520, t, dt); vignette();
    ctx.save(); ctx.shadowColor = 'rgba(255,120,30,.55)'; ctx.shadowBlur = 14; text(ACTO1.titulo, 480, 62, 32, GOLD, 'center'); ctx.restore();
    let y = 108;
    for (const p of ACTO1.historia) for (const l of wrap(p, 760, 18)) { text(l, 480, y, 18, '#e6dcc4', 'center', '400', false); y += 25; y += 0; }
    y += 14;
    ctx.strokeStyle = 'rgba(232,200,114,.4)'; ctx.beginPath(); ctx.moveTo(240, y - 10); ctx.lineTo(720, y - 10); ctx.stroke();
    for (const f of ACTO1.fases) {
        ctx.fillStyle = 'rgba(8,4,3,.7)'; ctx.fillRect(110, y, 740, 46); ctx.strokeStyle = 'rgba(232,200,114,.35)'; ctx.strokeRect(110.5, y + 0.5, 739, 45);
        text(String(f.n), 134, y + 32, 26, GOLD, 'center');
        text(f.lugar, 168, y + 20, 17, '#f3e6c4', 'left', '700', false);
        text(f.enemigos, 168, y + 38, 12, '#b9a98a', 'left', '400', false);
        text('Jefe: ' + f.jefe, 840, y + 28, 13, '#d98a6a', 'right', '400', false);
        y += 54;
    }
    button('◀ VOLVER', 40, 484, 150, 40, () => { scene = 'select'; });
    button('▶ FASE 1', 770, 484, 150, 40, () => { iniciarFase1(HEROES[sel]); scene = 'fase1'; }, true);
}
function drawFase1(dt) {
    ctx.fillStyle = '#0a0605'; ctx.fillRect(0, 0, W, H); vignette();
    text('FASE 1 · LA ESCUELA', 480, 220, 38, GOLD, 'center');
    text('Zombis de huerta · jefe: El Zombi Mayor', 480, 258, 16, '#d9c9a3', 'center', '400', false);
    text('En construcción: la próxima parte del juego.', 480, 310, 15, '#8c7f68', 'center', '400', false);
    const h = HEROES[sel];
    text('Jugás con ' + h.name + ' (' + h.clase + ')', 480, 340, 14, h.color, 'center', '400', false);
    button('◀ VOLVER', 40, 484, 150, 40, () => { scene = 'story'; });
}

/* ---------- bucle y entrada ---------- */
function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    btns = [];
    ctx.clearRect(0, 0, W, H);
    if (scene === 'select') drawSelect(dt); else if (scene === 'story') drawStory(dt); else if (G) { actualizarFase1(dt); dibujarFase1(dt); } else drawFase1(dt);
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function pos(e) { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
function whatsAt(p) {
    for (const b of btns) if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) return { btn: b.label, b };
    if (scene === 'select') for (const s of slotList()) if (s.k === 'hero' && p.x >= s.x && p.x <= s.x + s.w && p.y >= s.y && p.y <= s.y + s.h) return { hero: s.i };
    return null;
}
cv.addEventListener('pointermove', e => { if (scene === 'fase1') ponerPuntero(pos(e)); hover = whatsAt(pos(e)); cv.style.cursor = hover ? 'pointer' : 'default'; });
cv.addEventListener('pointerdown', e => {
    const w = whatsAt(pos(e)); hover = w;
    if (!w) { if (scene === 'fase1') clicFase1(pos(e), e.button === 2); return; }
    if (w.b) w.b.onClick(); else if (w.hero !== undefined) sel = w.hero;
});
addEventListener('pointerup', sueltaFase1);
cv.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keyup', e => teclaFase1(e, false));
addEventListener('keydown', e => {
    if (scene === 'fase1' && G) { teclaFase1(e, true); return; }
    if (scene === 'select') {
        if (e.code === 'ArrowLeft') sel = (sel + HEROES.length - 1) % HEROES.length;
        if (e.code === 'ArrowRight') sel = (sel + 1) % HEROES.length;
        if (e.code === 'Enter' || e.code === 'Space') scene = 'story';
    } else if (scene === 'story') {
        if (e.code === 'Escape') scene = 'select'; if (e.code === 'Enter') { iniciarFase1(HEROES[sel]); scene = 'fase1'; }
    } else if (e.code === 'Escape') scene = 'story';
});
