/**
 * 深度还原参考图（EasyMai / 舞萌DX 2027）艺术风格的纯 Canvas2D B50 渲染器
 * 核心特征：
 *  - 上深下白的双段式卡片（上部为高饱和难度色，底部为纯白徽章托盘）
 *  - 顶部白色名牌框 + 竖向头像 + 彩虹/金色 Rating 槽 + 印章式段位框 + 牌子徽标
 *  - 紧凑 5 列排版、 crisp 白边圆角卡片、光泽文字与金属评级图标
 *  - 不使用学号，始终使用用户上传的昵称与头像
 */

const NUM_FONT = '"Barlow","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
const CANVAS_W = 2000;
const CANVAS_H = 1760;

// 高对比纯色分框：沉稳饱满的难度主色，确保白色文字在任意浅/深主题背景上都锐利易读
const TIER_STYLES = {
    BASIC: {
        top1: '#16a34a', top2: '#15803d',
        border: '#dcfce7',
        tray: '#ffffff',
        text: '#ffffff', subText: 'rgba(255,255,255,0.96)', divider: 'rgba(255,255,255,0.72)',
        star: '#fef08a',
        tagBg: '#14532d',
        textShadow: 'rgba(5,46,22,0.45)',
    },
    ADVANCED: {
        top1: '#d97706', top2: '#b45309',
        border: '#fef3c7',
        tray: '#ffffff',
        text: '#ffffff', subText: 'rgba(255,255,255,0.96)', divider: 'rgba(255,255,255,0.72)',
        star: '#fef08a',
        tagBg: '#78350f',
        textShadow: 'rgba(69,26,3,0.48)',
    },
    EXPERT: {
        top1: '#e11d48', top2: '#be123c',
        border: '#ffe4e6',
        tray: '#ffffff',
        text: '#ffffff', subText: 'rgba(255,255,255,0.96)', divider: 'rgba(255,255,255,0.72)',
        star: '#fde047',
        tagBg: '#881337',
        textShadow: 'rgba(76,5,25,0.45)',
    },
    MASTER: {
        top1: '#7c3aed', top2: '#5b21b6',
        border: '#ede9fe',
        tray: '#ffffff',
        text: '#ffffff', subText: 'rgba(255,255,255,0.96)', divider: 'rgba(255,255,255,0.72)',
        star: '#fde047',
        tagBg: '#4c1d95',
        textShadow: 'rgba(46,16,101,0.48)',
    },
    REMASTER: {
        top1: '#faf5ff', top2: '#ede9fe',
        border: '#7c3aed',
        tray: '#ffffff',
        text: '#4c1d95', subText: '#5b21b6', divider: 'rgba(109,40,217,0.48)',
        star: '#a21caf',
        tagBg: '#5b21b6',
        isLight: true,
    },
};

const JACKET_PALETTES = {
    math:     { bg1: '#1e3a8a', bg2: '#3b82f6', acc1: '#7dd3fc', acc2: '#fef08a', ink: '#ffffff', symbol: '∑', sub: 'MATH' },
    optic:    { bg1: '#0f172a', bg2: '#312e81', acc1: '#38bdf8', acc2: '#f472b6', ink: '#ffffff', symbol: '△', sub: 'OPTC' },
    physics:  { bg1: '#312e81', bg2: '#7c3aed', acc1: '#c4b5fd', acc2: '#38bdf8', ink: '#ffffff', symbol: '⚛', sub: 'PHYS' },
    ee:       { bg1: '#0f172a', bg2: '#0e7490', acc1: '#67e8f9', acc2: '#fde047', ink: '#ffffff', symbol: '⚡', sub: 'ELEC' },
    cs:       { bg1: '#4c0519', bg2: '#e11d48', acc1: '#fdba74', acc2: '#fde047', ink: '#ffffff', symbol: '</>', sub: 'CODE' },
    mech:     { bg1: '#451a03', bg2: '#d97706', acc1: '#fde68a', acc2: '#fb923c', ink: '#ffffff', symbol: '⚙', sub: 'MECH' },
    chem:     { bg1: '#083344', bg2: '#0d9488', acc1: '#5eead4', acc2: '#bae6fd', ink: '#ffffff', symbol: '⬡', sub: 'CHEM' },
    bio:      { bg1: '#14532d', bg2: '#16a34a', acc1: '#bbf7d0', acc2: '#fef08a', ink: '#ffffff', symbol: '✿', sub: 'BIOS' },
    econ:     { bg1: '#3f2e05', bg2: '#b45309', acc1: '#fde68a', acc2: '#7dd3fc', ink: '#ffffff', symbol: '¥', sub: 'ECON' },
    eng:      { bg1: '#500724', bg2: '#db2777', acc1: '#fbcfe8', acc2: '#fde047', ink: '#ffffff', symbol: 'Aa', sub: 'LANG' },
    intro:    { bg1: '#052e16', bg2: '#0284c7', acc1: '#86efac', acc2: '#7dd3fc', ink: '#ffffff', symbol: '◈', sub: 'ENGR' },
    politics: { bg1: '#450a0a', bg2: '#be123c', acc1: '#fda4af', acc2: '#fde047', ink: '#ffffff', symbol: '❀', sub: 'CIVI' },
    art:      { bg1: '#3b0764', bg2: '#c026d3', acc1: '#f9a8d4', acc2: '#99f6e4', ink: '#ffffff', symbol: '✦', sub: 'ARTS' },
    pe:       { bg1: '#0c4a6e', bg2: '#06b6d4', acc1: '#bae6fd', acc2: '#bef264', ink: '#ffffff', symbol: '★', sub: 'SPRT' },
    lab:      { bg1: '#064e3b', bg2: '#14b8a6', acc1: '#a7f3d0', acc2: '#fef08a', ink: '#ffffff', symbol: '⬢', sub: 'LABS' },
    general:  { bg1: '#1e293b', bg2: '#6366f1', acc1: '#c4b5fd', acc2: '#7dd3fc', ink: '#ffffff', symbol: '◆', sub: 'CORE' },
};

function resetShadow(ctx) {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
}

function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
    const s = String(text || '');
    if (ctx.measureText(s).width <= maxWidth) return s;
    let out = s;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
        out = out.slice(0, -1);
    }
    return out + '…';
}

function seededRand(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return () => {
        s = (s * 16807) % 2147483647;
        return (s - 1) / 2147483646;
    };
}

function drawSparkle(ctx, x, y, r, color, alpha = 0.85) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        ctx.lineTo(Math.cos(a + Math.PI / 4) * (r * 0.25), Math.sin(a + Math.PI / 4) * (r * 0.25));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

function drawDiamond(ctx, x, y, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.78, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.78, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
}

export const B50_THEMES = [
    {
        id: 'cherry',
        name: '樱粉星河',
        bgStops: ['#ffd6e6', '#ffe4f0', '#fff4f9', '#e2f0ff', '#f3e8ff'],
        glows: ['rgba(255,255,255,0.68)', 'rgba(186,230,253,0.40)', 'rgba(255,243,224,0.45)'],
        plateStops: ['#eef2ff', '#fdf2f8', '#e0f2fe', '#ede9fe'],
        plateGlow: ['rgba(244,114,182,0.28)', 'rgba(167,139,250,0.16)'],
        sparkleCols: ['#ffffff', '#fde047', '#f9a8d4', '#7dd3fc'],
        divGrad: ['#e11d48', '#7c3aed', '#2563eb'],
    },
    {
        id: 'ocean',
        name: '海盐晴空',
        bgStops: ['#d6f0ff', '#e4f6ff', '#f4fbff', '#e0e7ff', '#eef2ff'],
        glows: ['rgba(255,255,255,0.68)', 'rgba(125,211,252,0.36)', 'rgba(167,243,208,0.32)'],
        plateStops: ['#ecfeff', '#e0f2fe', '#f0fdfa', '#dbeafe'],
        plateGlow: ['rgba(56,189,248,0.28)', 'rgba(45,212,191,0.16)'],
        sparkleCols: ['#ffffff', '#7dd3fc', '#6ee7b7', '#fde047'],
        divGrad: ['#0284c7', '#4f46e5', '#06b6d4'],
    },
    {
        id: 'sunset',
        name: '暮光珊瑚',
        bgStops: ['#ffe2d6', '#ffd9e6', '#fff2de', '#e6edff', '#ffe6f0'],
        glows: ['rgba(255,247,237,0.68)', 'rgba(253,186,116,0.32)', 'rgba(249,168,212,0.32)'],
        plateStops: ['#fff7ed', '#fff1f2', '#fef3c7', '#fce7f3'],
        plateGlow: ['rgba(251,146,60,0.28)', 'rgba(244,114,182,0.16)'],
        sparkleCols: ['#ffffff', '#fde047', '#fdba74', '#f472b6'],
        divGrad: ['#d97706', '#e11d48', '#7c3aed'],
    },
    {
        id: 'night',
        name: '夜幕极光',
        bgStops: ['#1e1b4b', '#312e81', '#172554', '#0f172a', '#2e1065'],
        glows: ['rgba(236,72,153,0.22)', 'rgba(56,189,248,0.20)', 'rgba(168,85,247,0.24)'],
        plateStops: ['#e0e7ff', '#f3e8ff', '#dbeafe', '#fae8ff'],
        plateGlow: ['rgba(192,132,252,0.30)', 'rgba(56,189,248,0.20)'],
        sparkleCols: ['#ffffff', '#fde047', '#f0abfc', '#7dd3fc'],
        divGrad: ['#f472b6', '#8b5cf6', '#38bdf8'],
        isDark: true,
    },
    {
        id: 'matcha',
        name: '春日抹茶',
        bgStops: ['#e0f7e3', '#fef6c3', '#e4f7f2', '#daf5e6', '#eaf5ff'],
        glows: ['rgba(255,255,255,0.68)', 'rgba(134,239,172,0.30)', 'rgba(254,240,138,0.30)'],
        plateStops: ['#f0fdf4', '#fefce8', '#ecfeff', '#dcfce7'],
        plateGlow: ['rgba(74,222,128,0.24)', 'rgba(250,204,21,0.16)'],
        sparkleCols: ['#ffffff', '#4ade80', '#fde047', '#38bdf8'],
        divGrad: ['#15803d', '#0284c7', '#65a30d'],
    },
    {
        id: 'galaxy',
        name: '彩虹棱镜',
        bgStops: ['#fde2f0', '#eae4ff', '#dfe9ff', '#dff8ea', '#fef3c7'],
        glows: ['rgba(255,255,255,0.68)', 'rgba(196,181,253,0.34)', 'rgba(249,168,212,0.32)'],
        plateStops: ['#fdf2f8', '#fefce8', '#ecfeff', '#f3e8ff'],
        plateGlow: ['rgba(168,85,247,0.26)', 'rgba(250,204,21,0.18)'],
        sparkleCols: ['#ffffff', '#f472b6', '#fde047', '#38bdf8', '#4ade80'],
        divGrad: ['#e11d48', '#d97706', '#2563eb'],
    },
];

function getThemeById(id) {
    return B50_THEMES.find(t => t.id === id) || B50_THEMES[0];
}

function drawBackground(ctx, bgImage, theme, seed) {
    // 参考 maib50 成图背景：B35 暖粉/主题上章 → 中部柔白云雾过渡 → B15 清透冰蓝/微彩下章 + 半调波点 + 柔光放射
    const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
    const stops = theme.bgStops;
    g.addColorStop(0.00, stops[0]);
    g.addColorStop(0.28, stops[1]);
    g.addColorStop(0.54, stops[2]);
    g.addColorStop(0.64, '#ffffff'); // B35 / B15 之间的柔和云雾分界亮带
    g.addColorStop(0.72, stops[3]);
    g.addColorStop(1.00, stops[4] || stops[3]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 若用户手动上传了自定义底图，柔和铺底并叠一层轻雾保对比度
    if (bgImage) {
        ctx.save();
        ctx.globalAlpha = 0.68;
        const scale = Math.max(CANVAS_W / bgImage.width, CANVAS_H / bgImage.height);
        const dw = bgImage.width * scale;
        const dh = bgImage.height * scale;
        ctx.drawImage(bgImage, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
        ctx.globalAlpha = 0.30;
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.restore();
    }

    // 1) 大胆高饱和斜向街机海报色带（四角破版张力，无角色）
    ctx.save();
    const stripeCols = theme.divGrad || ['#e11d48', '#7c3aed', '#2563eb'];
    const drawBand = (x0, y0, x1, y1, w, col, alpha) => {
        ctx.save();
        ctx.globalAlpha = theme.isDark ? alpha * 0.55 : alpha;
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
        ctx.restore();
    };
    // 左上角斜向彩虹三连带
    drawBand(-100, 180, 480, -80, 62, stripeCols[0], 0.55);
    drawBand(-80, 260, 620, -60, 28, '#fde047', 0.68);
    drawBand(-60, 320, 720, -40, 14, stripeCols[1], 0.45);
    // 右上角斜向冲撞色带
    drawBand(CANVAS_W - 520, -60, CANVAS_W + 100, 220, 58, stripeCols[2], 0.52);
    drawBand(CANVAS_W - 640, -70, CANVAS_W + 80, 300, 24, '#f472b6', 0.55);
    drawBand(CANVAS_W - 720, -60, CANVAS_W + 60, 360, 10, '#ffffff', 0.72);
    // 两侧边缘垂直动感色条
    drawBand(18, 420, 18, 1080, 12, stripeCols[0], 0.28);
    drawBand(CANVAS_W - 18, 460, CANVAS_W - 18, 1120, 12, stripeCols[2], 0.28);
    ctx.restore();

    // 2) 舞萌标志性八键同心圆环平面主视觉（机台 DNA，无角色）
    ctx.save();
    const ringCx = CANVAS_W / 2;
    const ringCy = 1285;
    ctx.globalAlpha = theme.isDark ? 0.16 : 0.36;
    ctx.strokeStyle = '#ffffff';
    for (const [rrR, lw, dash, col] of [
        [360, 26, [], '#ffffff'],
        [455, 8, [32, 18], stripeCols[0]],
        [560, 18, [], '#ffffff'],
        [690, 5, [18, 14], stripeCols[2]],
        [830, 14, [], 'rgba(255,255,255,0.65)'],
    ]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.arc(ringCx, ringCy, rrR, 0, Math.PI * 2);
        ctx.stroke();
    }
    ctx.setLineDash([]);
    // 圆环上 8 枚按键菱形刻度
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const bx = ringCx + Math.cos(a) * 560;
        const by = ringCy + Math.sin(a) * 560;
        drawDiamond(ctx, bx, by, 14, i % 2 === 0 ? '#fde047' : '#ffffff');
    }
    ctx.restore();

    // 3) 彩粉/冰蓝双向印刷半调波点纹理（明显街机印刷感）
    ctx.save();
    const step = 36;
    for (let y = 18; y < CANVAS_H; y += step) {
        const rowShift = ((y / step) % 2) * (step / 2);
        for (let x = 18; x < CANVAS_W; x += step) {
            const dx = (x + rowShift - CANVAS_W / 2) / (CANVAS_W / 2);
            const dy = (y - CANVAS_H * 0.48) / (CANVAS_H * 0.52);
            const edge = Math.min(1, Math.hypot(dx, dy));
            if (edge < 0.32) continue;
            const r = 1.6 + (edge - 0.32) * 8.2;
            const isLower = y > 1280;
            ctx.fillStyle = theme.isDark
                ? 'rgba(255,255,255,0.12)'
                : (isLower ? 'rgba(56,189,248,0.22)' : 'rgba(244,114,182,0.22)');
            ctx.beginPath();
            ctx.arc(x + rowShift, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();

    // 4) 柔和光晕云团（B30 四角 + 中部高亮带 + B10 底部）
    const glowCoords = [
        [240, 160, 460],
        [1780, 220, 480],
        [1000, 1280, 780],
        [220, 1620, 420],
        [1780, 1640, 420],
    ];
    glowCoords.forEach(([bx, by, br], i) => {
        const rg = ctx.createRadialGradient(bx, by, 16, bx, by, br);
        rg.addColorStop(0, theme.glows[i % theme.glows.length] || 'rgba(255,255,255,0.52)');
        rg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    });

    // 5) 从右下角升起、左侧为顶部的超大宽幅彩虹半拱（总宽 ≈ 画面宽度一半 1000px，柔透不抢卡）
    ctx.save();
    const rbCols = ['#fb7185', '#fbbf24', '#4ade80', '#38bdf8', '#c084fc'];
    const bandW = 204; // 5 条 × 200px ≈ 1000px（画面宽度一半）
    rbCols.forEach((col, i) => {
        ctx.globalAlpha = theme.isDark ? 0.16 : 0.24;
        ctx.strokeStyle = col;
        ctx.lineWidth = bandW;
        ctx.lineCap = 'butt';
        const off = i * 200 - 300;
        ctx.beginPath();
        // 起点：右下角；弧度宽阔柔顺向上左拱起；终点：左侧边缘高处（左边为顶部）
        ctx.moveTo(CANVAS_W + 120, CANVAS_H + 80 + off);
        ctx.bezierCurveTo(
            CANVAS_W * 0.72, CANVAS_H * 0.42 + off,
            CANVAS_W * 0.30, 340 + off,
            -120, 420 + off
        );
        ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.restore();

    // 6) 底部左右大胆对称斜切三角 + 撞色细条
    ctx.save();
    ctx.globalAlpha = theme.isDark ? 0.28 : 0.48;
    ctx.fillStyle = stripeCols[0];
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H - 180);
    ctx.lineTo(290, CANVAS_H);
    ctx.lineTo(0, CANVAS_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, CANVAS_H - 196);
    ctx.lineTo(318, CANVAS_H);
    ctx.lineTo(300, CANVAS_H);
    ctx.lineTo(0, CANVAS_H - 184);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = stripeCols[2];
    ctx.beginPath();
    ctx.moveTo(CANVAS_W, CANVAS_H - 180);
    ctx.lineTo(CANVAS_W - 290, CANVAS_H);
    ctx.lineTo(CANVAS_W, CANVAS_H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(CANVAS_W, CANVAS_H - 196);
    ctx.lineTo(CANVAS_W - 318, CANVAS_H);
    ctx.lineTo(CANVAS_W - 300, CANVAS_H);
    ctx.lineTo(CANVAS_W, CANVAS_H - 184);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 5) 随种子变化的闪星、菱形与彩色飘带碎点
    const rand = seededRand(Number(seed) || 20270808);
    const cols = theme.sparkleCols || ['#ffffff', '#fde68a', '#fbcfe8', '#bae6fd'];
    for (let i = 0; i < 96; i++) {
        const sx = rand() * CANVAS_W;
        const sy = rand() * CANVAS_H;
        const sr = 5 + rand() * 14;
        const col = cols[Math.floor(rand() * cols.length)];
        if (i % 6 === 0) {
            drawDiamond(ctx, sx, sy, sr * 0.58, col);
        } else if (i % 6 === 1) {
            ctx.save();
            ctx.globalAlpha = theme.isDark ? 0.25 : 0.45;
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.arc(sx, sy, sr * 0.45, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        } else {
            drawSparkle(ctx, sx, sy, sr, col, 0.35 + rand() * 0.5);
        }
    }

    // 6) 细腻内衬描边光晕（海报收边）
    ctx.save();
    ctx.strokeStyle = theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.72)';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, CANVAS_W - 10, CANVAS_H - 10);
    ctx.restore();
}

function drawRatingBar(ctx, x, y, w, h, totalRating) {
    // USST RATING 分数段位变色框（10 档复刻舞萌 DX 白→蓝→绿→黄→红→紫→铜→银→金→虹）
    ctx.save();
    rr(ctx, x, y, w, h, 11);
    const bg = ctx.createLinearGradient(x, y, x + w, y);
    let labelColor = '#1e293b';
    let numColor = '#fde047';
    if (totalRating >= 9000) {
        // 虹框 (Rainbow) — B40 顶尖学霸
        bg.addColorStop(0.00, '#f9a8d4');
        bg.addColorStop(0.25, '#fde047');
        bg.addColorStop(0.50, '#6ee7b7');
        bg.addColorStop(0.75, '#7dd3fc');
        bg.addColorStop(1.00, '#c4b5fd');
        labelColor = '#1e1b4b';
        numColor = '#ffffff';
    } else if (totalRating >= 8400) {
        // 金框 (Gold)
        bg.addColorStop(0, '#fef9c3');
        bg.addColorStop(0.5, '#facc15');
        bg.addColorStop(1, '#d97706');
        labelColor = '#713f12';
        numColor = '#fef08a';
    } else if (totalRating >= 7800) {
        // 银框 (Silver)
        bg.addColorStop(0, '#f8fafc');
        bg.addColorStop(0.5, '#cbd5e1');
        bg.addColorStop(1, '#64748b');
        labelColor = '#0f172a';
        numColor = '#f8fafc';
    } else if (totalRating >= 7200) {
        // 铜框 (Bronze)
        bg.addColorStop(0, '#fed7aa');
        bg.addColorStop(0.5, '#fb923c');
        bg.addColorStop(1, '#b45309');
        labelColor = '#431407';
        numColor = '#fed7aa';
    } else if (totalRating >= 6500) {
        // 紫框 (Purple)
        bg.addColorStop(0, '#e9d5ff');
        bg.addColorStop(0.5, '#a855f7');
        bg.addColorStop(1, '#6d28d9');
        labelColor = '#2e1065';
        numColor = '#f3e8ff';
    } else if (totalRating >= 5500) {
        // 红框 (Red)
        bg.addColorStop(0, '#fecdd3');
        bg.addColorStop(0.5, '#fb7185');
        bg.addColorStop(1, '#be123c');
        labelColor = '#4c0519';
        numColor = '#ffe4e6';
    } else if (totalRating >= 4400) {
        // 黄框 (Yellow)
        bg.addColorStop(0, '#fef9c3');
        bg.addColorStop(0.55, '#facc15');
        bg.addColorStop(1, '#ca8a04');
        labelColor = '#713f12';
        numColor = '#fef08a';
    } else if (totalRating >= 3000) {
        // 绿框 (Green)
        bg.addColorStop(0, '#bbf7d0');
        bg.addColorStop(0.5, '#4ade80');
        bg.addColorStop(1, '#15803d');
        labelColor = '#052e16';
        numColor = '#dcfce7';
    } else if (totalRating >= 1500) {
        // 蓝框 (Blue)
        bg.addColorStop(0, '#bae6fd');
        bg.addColorStop(0.5, '#38bdf8');
        bg.addColorStop(1, '#0284c7');
        labelColor = '#0c4a6e';
        numColor = '#e0f2fe';
    } else {
        // 白框 (White)
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(1, '#cbd5e1');
        labelColor = '#334155';
        numColor = '#f8fafc';
    }
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 顶部柔和金属高光
    ctx.save();
    rr(ctx, x, y, w, h, 11);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.32)';
    ctx.fillRect(x, y, w, h * 0.42);
    ctx.restore();

    // 左侧文字 USST RATING（深色高对比确保清晰可读）
    ctx.fillStyle = labelColor;
    ctx.font = '900 12px "Barlow","Segoe UI",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('USST', x + 12, y + h * 0.34);
    ctx.font = '900 10px "Barlow","Segoe UI",sans-serif';
    ctx.fillText('RATING', x + 12, y + h * 0.70);

    // 深色数字底槽
    const dx = x + 66;
    const dw = w - 73;
    rr(ctx, dx, y + 5, dw, h - 10, 7);
    ctx.fillStyle = '#181826';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.stroke();

    // 数字（匹配对应档位高对比亮色）
    ctx.font = `900 29px ${NUM_FONT}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = numColor;
    ctx.fillText(String(totalRating), dx + dw - 11, y + h / 2 + 1);
    ctx.restore();
}

function drawHeader(ctx, data, opts, images, theme, seed) {
    const topY = 26;
    const headerH = 212;

    // 1) 右侧：紧贴参考图「舞萌DX 2027」立体贴纸风标志（加柔光高光、紧凑双云朵、圆润粉白渐变 2027）
    const logoCX = CANVAS_W - 246;
    ctx.save();
    ctx.translate(logoCX, topY + 106);
    ctx.scale(1.18, 1.18);

    const drawCuteCloud = (cx, cy, s) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(s, s);
        const cloudPath = () => {
            ctx.beginPath();
            ctx.arc(-16, 4, 11, Math.PI * 0.5, Math.PI * 1.45);
            ctx.arc(-3, -6, 14, Math.PI * 0.95, Math.PI * 1.9);
            ctx.arc(14, -2, 11, Math.PI * 1.15, Math.PI * 0.25);
            ctx.arc(20, 6, 9, Math.PI * 1.4, Math.PI * 0.5);
            ctx.lineTo(-16, 15);
            ctx.closePath();
        };
        cloudPath();
        ctx.lineWidth = 7;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1b265e';
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
    };

    // 彩虹弧线（紧凑贴在左上）
    ctx.save();
    ctx.translate(-82, -38);
    ctx.rotate(-0.24);
    const rbCols = ['#ff4d8d', '#ff922b', '#ffd43b', '#38d9a9', '#339af0'];
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 38, Math.PI * 0.96, Math.PI * 1.98);
    ctx.lineWidth = 30;
    ctx.strokeStyle = '#1b265e';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 38, Math.PI * 0.96, Math.PI * 1.98);
    ctx.lineWidth = 23;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    rbCols.forEach((col, i) => {
        ctx.beginPath();
        ctx.arc(0, 0, 47 - i * 4.4, Math.PI * 0.96, Math.PI * 1.98);
        ctx.lineWidth = 4.9;
        ctx.strokeStyle = col;
        ctx.stroke();
    });
    ctx.restore();

    // 两朵白云（贴近字母边沿）
    drawCuteCloud(-112, -20, 0.72);
    drawCuteCloud(72, -62, 0.74);

    // 上层：与 2027 同款 3D 珍珠白+粉紫立体贴纸风 USST（居中对齐，移除旁边 B50 标）
    const usstLetters = [
        { ch: 'U', x: -66, y: -38 },
        { ch: 'S', x: -22, y: -38 },
        { ch: 'S', x: 22,  y: -38 },
        { ch: 'T', x: 66,  y: -38 },
    ];
    const uFont = 'italic 900 58px "Segoe UI Black","Arial Black",sans-serif';
    const uPinkGrad = ctx.createLinearGradient(-96, -64, 96, -12);
    uPinkGrad.addColorStop(0, '#ff64a8');
    uPinkGrad.addColorStop(0.5, '#c084fc');
    uPinkGrad.addColorStop(1, '#f03e94');
    const uFaceGrad = ctx.createLinearGradient(0, -64, 0, -12);
    uFaceGrad.addColorStop(0, '#ffffff');
    uFaceGrad.addColorStop(0.62, '#fff5fa');
    uFaceGrad.addColorStop(1, '#fce7f3');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = uFont;

    // 1) 深蓝厚外轮廓 + 柔和底影
    ctx.save();
    ctx.shadowColor = 'rgba(27,38,94,0.22)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    for (const l of usstLetters) {
        ctx.lineWidth = 22;
        ctx.strokeStyle = '#1b265e';
        ctx.strokeText(l.ch, l.x, l.y + 4);
    }
    ctx.restore();

    // 2) 粗白贴纸外边
    for (const l of usstLetters) {
        ctx.lineWidth = 17;
        ctx.strokeStyle = '#ffffff';
        ctx.strokeText(l.ch, l.x, l.y + 1);
    }

    // 3) 饱满热粉→紫立体厚边
    for (const l of usstLetters) {
        ctx.lineWidth = 10;
        ctx.strokeStyle = '#d63384';
        ctx.strokeText(l.ch, l.x, l.y + 4);
        ctx.fillStyle = uPinkGrad;
        ctx.fillText(l.ch, l.x, l.y + 4);
    }

    // 4) 洁白→淡粉饱满字面
    for (const l of usstLetters) {
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#f9a8d4';
        ctx.strokeText(l.ch, l.x, l.y - 1);
        ctx.fillStyle = uFaceGrad;
        ctx.fillText(l.ch, l.x, l.y - 1);
    }

    // 下层：饱满紧凑 3D 甜粉紫 2027（紧密咬合在上层下方）
    ctx.save();
    ctx.translate(-2, 30);
    ctx.rotate(-0.015);

    const drawDigitLayer = (ch, dx, dy, font, drawFn) => {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.font = font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineJoin = 'round';
        drawFn();
        ctx.restore();
    };

    const yFont = 'italic 900 94px "Segoe UI Black","Arial Black",sans-serif';
    const digits = [
        { ch: '2', x: -86, y: 2 },
        { ch: '0', x: -28, y: 2 },
        { ch: '2', x: 30,  y: 2 },
        { ch: '7', x: 88,  y: 2 },
    ];

    // 深蓝厚外轮廓 + 柔和底影
    ctx.save();
    ctx.shadowColor = 'rgba(27,38,94,0.24)';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 6;
    for (const d of digits) {
        drawDigitLayer(d.ch, d.x, d.y + 6, yFont, () => {
            ctx.lineWidth = 30;
            ctx.strokeStyle = '#1b265e';
            ctx.strokeText(d.ch, 0, 0);
        });
    }
    ctx.restore();

    // 粗白贴纸外边
    for (const d of digits) {
        drawDigitLayer(d.ch, d.x, d.y + 2, yFont, () => {
            ctx.lineWidth = 23;
            ctx.strokeStyle = '#ffffff';
            ctx.strokeText(d.ch, 0, 0);
        });
    }

    // 饱满热粉→紫立体厚边
    const pGrad = ctx.createLinearGradient(-120, -34, 120, 44);
    pGrad.addColorStop(0, '#ff64a8');
    pGrad.addColorStop(0.5, '#c084fc');
    pGrad.addColorStop(1, '#f03e94');
    for (const d of digits) {
        drawDigitLayer(d.ch, d.x, d.y + 6, yFont, () => {
            ctx.lineWidth = 14;
            ctx.strokeStyle = '#d63384';
            ctx.strokeText(d.ch, 0, 0);
            ctx.fillStyle = pGrad;
            ctx.fillText(d.ch, 0, 0);
        });
    }

    // 洁白→淡粉饱满字面（四个数字统一采用立体珍珠贴纸质感）
    const faceGrad = ctx.createLinearGradient(0, -34, 0, 34);
    faceGrad.addColorStop(0, '#ffffff');
    faceGrad.addColorStop(0.62, '#fff5fa');
    faceGrad.addColorStop(1, '#fce7f3');
    for (const d of digits) {
        drawDigitLayer(d.ch, d.x, d.y - 2, yFont, () => {
            ctx.lineWidth = 4;
            ctx.strokeStyle = '#f9a8d4';
            ctx.strokeText(d.ch, 0, 0);
            ctx.fillStyle = faceGrad;
            ctx.fillText(d.ch, 0, 0);
        });
    }

    ctx.restore();

    drawSparkle(ctx, -124, 18, 9, '#ffffff', 0.92);
    drawSparkle(ctx, 130, -6, 11, '#fde047', 0.95);
    ctx.restore();

    // 2) 左侧：全幅展板式玩家名牌（靠左摆放，右侧留给 USST B50« 2027 标志）
    const cardX = 48;
    const cardY = topY + 12;
    const cardW = 1440;
    const cardH = 192;

    // 展板投影
    ctx.save();
    ctx.shadowColor = 'rgba(88,28,135,0.22)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;
    rr(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // 展板裁剪背景（优先使用用户上传的「顶部展板」图片，否则渲染柔和街机插画风渐变底）
    ctx.save();
    rr(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.clip();
    if (images.plate) {
        const s = Math.max(cardW / images.plate.width, cardH / images.plate.height);
        const dw = images.plate.width * s;
        const dh = images.plate.height * s;
        ctx.drawImage(images.plate, cardX + (cardW - dw) / 2, cardY + (cardH - dh) / 2, dw, dh);
        // 仅在左侧信息区叠加轻柔半透遮罩，右侧插画清晰完整展现
        const veil = ctx.createLinearGradient(cardX, cardY, cardX + cardW * 0.68, cardY);
        veil.addColorStop(0, 'rgba(255,255,255,0.42)');
        veil.addColorStop(0.55, 'rgba(255,255,255,0.14)');
        veil.addColorStop(1, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = veil;
        ctx.fillRect(cardX, cardY, cardW, cardH);
    } else {
        // 按随机主题预设绘制梦幻街机姓名框底板（含随机光晕、波点与星芒）
        const npBg = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
        npBg.addColorStop(0, theme.plateStops[0]);
        npBg.addColorStop(0.36, theme.plateStops[1]);
        npBg.addColorStop(0.72, theme.plateStops[2]);
        npBg.addColorStop(1, theme.plateStops[3]);
        ctx.fillStyle = npBg;
        ctx.fillRect(cardX, cardY, cardW, cardH);

        const randP = seededRand((Number(seed) || 2027) + 919);
        const g1 = ctx.createRadialGradient(
            cardX + cardW * (0.74 + randP() * 0.14),
            cardY + cardH * (0.34 + randP() * 0.34),
            20,
            cardX + cardW * 0.80,
            cardY + cardH * 0.48,
            320
        );
        g1.addColorStop(0, theme.plateGlow[0]);
        g1.addColorStop(0.55, theme.plateGlow[1]);
        g1.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(cardX, cardY, cardW, cardH);

        // 右侧随机斜射光束
        ctx.fillStyle = 'rgba(255,255,255,0.34)';
        for (let i = 0; i < 4; i++) {
            const sx = cardX + cardW * 0.54 + i * 160 + (randP() - 0.5) * 30;
            ctx.beginPath();
            ctx.moveTo(sx, cardY);
            ctx.lineTo(sx + 48 + randP() * 24, cardY);
            ctx.lineTo(sx - 18, cardY + cardH);
            ctx.lineTo(sx - 66 - randP() * 20, cardY + cardH);
            ctx.closePath();
            ctx.fill();
        }

        // 右侧随机星芒与泡泡圆环
        for (let i = 0; i < 12; i++) {
            const px = cardX + cardW * 0.62 + randP() * (cardW * 0.36);
            const py = cardY + 18 + randP() * (cardH - 36);
            const pr = 6 + randP() * 14;
            const col = theme.sparkleCols[Math.floor(randP() * theme.sparkleCols.length)];
            if (i % 3 === 0) {
                ctx.beginPath();
                ctx.arc(px, py, pr * 0.9, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,255,255,0.32)';
                ctx.fill();
                ctx.lineWidth = 1.8;
                ctx.strokeStyle = col;
                ctx.stroke();
            } else if (i % 3 === 1) {
                drawDiamond(ctx, px, py, pr * 0.58, col);
            } else {
                drawSparkle(ctx, px, py, pr * 0.95, col, 0.85);
            }
        }
    }
    // 固定白色渐变底（姓名框素材再花也不影响文字观感）+ 与背景一致的平面设计：斜条纹 / 半调点阵 / 彩虹细线 / 星芒
    {
        const fadeW = cardW * 0.64;
        const wg = ctx.createLinearGradient(cardX, 0, cardX + fadeW, 0);
        wg.addColorStop(0, 'rgba(255,255,255,0.98)');
        wg.addColorStop(0.55, 'rgba(255,255,255,0.93)');
        wg.addColorStop(0.82, 'rgba(255,255,255,0.55)');
        wg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = wg;
        ctx.fillRect(cardX, cardY, fadeW, cardH);

        // 粉 / 天蓝 斜向速度条纹（沿渐变边缘淡出）
        ctx.save();
        ctx.beginPath();
        ctx.rect(cardX, cardY, fadeW, cardH);
        ctx.clip();
        const stripes = [
            { off: 0.30, w: 46, c: 'rgba(244,114,182,0.20)' },
            { off: 0.36, w: 18, c: 'rgba(125,211,252,0.28)' },
            { off: 0.41, w: 8, c: 'rgba(253,224,71,0.32)' },
            { off: 0.52, w: 30, c: 'rgba(196,181,253,0.20)' },
        ];
        for (const s of stripes) {
            const sx = cardX + fadeW * s.off;
            ctx.fillStyle = s.c;
            ctx.beginPath();
            ctx.moveTo(sx, cardY); ctx.lineTo(sx + s.w, cardY);
            ctx.lineTo(sx + s.w - 70, cardY + cardH); ctx.lineTo(sx - 70, cardY + cardH);
            ctx.closePath(); ctx.fill();
        }
        // 半调点阵（左浓右淡）
        for (let i = 0; i < 26; i++) {
            for (let j = 0; j < 8; j++) {
                const dx = cardX + 190 + i * 24 + (j % 2) * 12;
                const dy = cardY + 14 + j * 24;
                const t = 1 - i / 26;
                if (dx > cardX + fadeW) continue;
                ctx.fillStyle = `rgba(244,114,182,${0.05 + t * 0.12})`;
                ctx.beginPath(); ctx.arc(dx, dy, 2.2 + t * 1.4, 0, Math.PI * 2); ctx.fill();
            }
        }
        // 底部细彩虹线
        const rb = ctx.createLinearGradient(cardX, 0, cardX + fadeW, 0);
        rb.addColorStop(0, 'rgba(244,114,182,0.85)');
        rb.addColorStop(0.35, 'rgba(253,224,71,0.8)');
        rb.addColorStop(0.65, 'rgba(125,211,252,0.8)');
        rb.addColorStop(1, 'rgba(196,181,253,0)');
        ctx.fillStyle = rb;
        ctx.fillRect(cardX, cardY + cardH - 7, fadeW, 4);
        ctx.restore();
        drawSparkle(ctx, cardX + fadeW * 0.62, cardY + 26, 9, '#f9a8d4', 0.9);
        drawSparkle(ctx, cardX + fadeW * 0.78, cardY + cardH - 34, 7, '#7dd3fc', 0.9);
    }
    ctx.restore();

    // 展板白边 + 柔和内蓝灰描边（还原参考图细腻金属外框）
    rr(ctx, cardX, cardY, cardW, cardH, 16);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#3b4a7a';
    ctx.stroke();
    rr(ctx, cardX + 2.5, cardY + 2.5, cardW - 5, cardH - 5, 14);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();

    // 左侧竖向头像框（清澈天蓝+纯白双层描边）
    const avX = cardX + 14;
    const avY = cardY + 14;
    const avW = 148;
    const avH = cardH - 28;
    ctx.save();
    rr(ctx, avX, avY, avW, avH, 12);
    ctx.clip();
    if (images.avatar) {
        const s = Math.max(avW / images.avatar.width, avH / images.avatar.height);
        const dw = images.avatar.width * s;
        const dh = images.avatar.height * s;
        ctx.drawImage(images.avatar, avX + (avW - dw) / 2, avY + (avH - dh) / 2, dw, dh);
    } else {
        const ag = ctx.createLinearGradient(avX, avY, avX + avW, avY + avH);
        ag.addColorStop(0, '#f9a8d4');
        ag.addColorStop(0.5, '#c4b5fd');
        ag.addColorStop(1, '#7dd3fc');
        ctx.fillStyle = ag;
        ctx.fillRect(avX, avY, avW, avH);
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.beginPath();
        ctx.arc(avX + avW / 2, avY + 56, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(avX + avW / 2, avY + 148, 54, Math.PI, 0);
        ctx.fill();
    }
    ctx.restore();
    rr(ctx, avX, avY, avW, avH, 12);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#38bdf8';
    ctx.stroke();
    rr(ctx, avX + 2, avY + 2, avW - 4, avH - 4, 10);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // 紧贴特写参考图：中左信息簇紧凑收敛至 ~540px，将右侧一半以上展板完整让给插画/真段位徽记！
    const infoX = avX + avW + 18;
    const infoW = Math.min(548, cardW - (avW + 58));

    // 第一行：USST RATING 框 + 同尺寸同质感配套牌子条（整齐双联仪表风格）
    drawRatingBar(ctx, infoX, cardY + 18, 252, 42, data.totalRating);

    const equippedPlate = opts.showPlate === false
        ? null
        : (opts.equippedPlate || data.defaultPlate || null);
    if (equippedPlate) {
        // 简约纯色配字牌子（与 USST RATING 同高同圆角白边，不繁琐堆叠）
        const px = infoX + 264;
        const py = cardY + 18;
        const pw = 140;
        const ph = 42;
        const isShen = equippedPlate.kind === '神';
        const isJiang = equippedPlate.kind === '将';
        const labelStr = String(equippedPlate.label || '');

        ctx.save();
        rr(ctx, px, py, pw, ph, 11);
        ctx.fillStyle = isShen ? '#9333ea' : isJiang ? '#e11d48' : '#059669';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();

        ctx.font = '900 20px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(fitText(ctx, labelStr, pw - 22), px + pw / 2, py + ph / 2 + 1);
        ctx.restore();
    }

    // 第二行：紧凑纯白圆角玩家名牌条 + 名字下方灰色小字称号 + 右侧段位铭牌
    const nameBoxY = cardY + 70;
    const nameBoxH = 60;
    const nameY = nameBoxY + nameBoxH / 2;
    const eqTitle = opts.equippedTitle || data.defaultTitle || null;

    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.12)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    rr(ctx, infoX, nameBoxY, infoW, nameBoxH, 12);
    ctx.fillStyle = 'rgba(255,255,255,0.97)';
    ctx.fill();
    ctx.restore();
    rr(ctx, infoX, nameBoxY, infoW, nameBoxH, 12);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(203,213,225,0.9)';
    ctx.stroke();

    const rawName = (opts.playerName || '').trim();
    const safeName = !rawName || /^\d{8,}$/.test(rawName) ? 'USSTer' : rawName;
    if (eqTitle?.label) {
        ctx.font = '900 32px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(fitText(ctx, safeName, infoW - 188), infoX + 20, nameY - 8);

        ctx.font = '600 13px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText(fitText(ctx, eqTitle.label, infoW - 188), infoX + 21, nameY + 16);
    } else {
        ctx.font = '900 38px "Segoe UI","Microsoft YaHei",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#0f172a';
        ctx.fillText(fitText(ctx, safeName, infoW - 188), infoX + 20, nameY + 1);
    }

    const danId = data.dan?.id || 'dan-0';
    // 舞萌 DX 原版段位金属配色（六段采用参考图同款复古古铜金）
    let danPal = ['#e2e8f0', '#94a3b8', '#475569', '#1e293b', '#f8fafc'];
    if (danId === 'dan-1' || danId === 'dan-2') danPal = ['#bbf7d0', '#34d399', '#059669', '#064e3b', '#ecfdf5'];
    else if (danId === 'dan-4') danPal = ['#bae6fd', '#38bdf8', '#0369a1', '#0c4a6e', '#f0f9ff'];
    else if (danId === 'dan-6') danPal = ['#fed7aa', '#d97706', '#9a3412', '#431407', '#fef3c7'];
    else if (danId === 'dan-8') danPal = ['#fecdd3', '#e11d48', '#881337', '#4c0519', '#fff1f2'];
    else if (danId === 'dan-10' || danId === 'dan-shin10') danPal = ['#fef08a', '#ea580c', '#991b1b', '#450a0a', '#fef9c3'];
    else if (danId === 'dan-kaiden' || danId === 'dan-urakaiden') danPal = ['#fbcfe8', '#fde047', '#9333ea', '#3b0764', '#ffffff'];

    const danW = 148;
    const danH = 44;
    const danX = infoX + infoW - danW - 8;
    const danY = nameY - danH / 2;

    // 舞萌官方段位認定盾牌（弧肩双尖 + 顶底中央菱尖冠饰）
    const drawDanShield = (x, y, w, h, ear = 9) => {
        const cx = x + w / 2;
        const my = y + h / 2;
        ctx.beginPath();
        ctx.moveTo(x + ear + 6, y);
        ctx.lineTo(cx - 10, y);
        ctx.lineTo(cx, y - 3);
        ctx.lineTo(cx + 10, y);
        ctx.lineTo(x + w - ear - 6, y);
        ctx.quadraticCurveTo(x + w - ear, y + 6, x + w, y + ear);
        ctx.lineTo(x + w - 4.5, my);
        ctx.lineTo(x + w, y + h - ear);
        ctx.quadraticCurveTo(x + w - ear, y + h - 6, x + w - ear - 6, y + h);
        ctx.lineTo(cx + 10, y + h);
        ctx.lineTo(cx, y + h + 3);
        ctx.lineTo(cx - 10, y + h);
        ctx.lineTo(x + ear + 6, y + h);
        ctx.quadraticCurveTo(x + ear, y + h - 6, x, y + h - ear);
        ctx.lineTo(x + 4.5, my);
        ctx.lineTo(x, y + ear);
        ctx.quadraticCurveTo(x + ear, y + 6, x + ear + 6, y);
        ctx.closePath();
    };

    ctx.save();
    ctx.shadowColor = 'rgba(15,23,42,0.34)';
    ctx.shadowBlur = 9;
    ctx.shadowOffsetY = 2.5;
    drawDanShield(danX, danY, danW, danH, 9);
    const danG = ctx.createLinearGradient(danX, danY, danX, danY + danH);
    danG.addColorStop(0.0, danPal[0]);
    danG.addColorStop(0.32, danPal[1]);
    danG.addColorStop(0.78, danPal[2]);
    danG.addColorStop(1.0, danPal[3]);
    ctx.fillStyle = danG;
    ctx.fill();
    ctx.restore();

    // 水平拉丝金属纹理 + 斜向镜面光泽带
    ctx.save();
    drawDanShield(danX, danY, danW, danH, 9);
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(danX, danY, danW, danH * 0.40);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let ly = danY + 5; ly < danY + danH; ly += 4) {
        ctx.fillRect(danX, ly, danW, 1);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(danX + 26, danY);
    ctx.lineTo(danX + 46, danY);
    ctx.lineTo(danX + 22, danY + danH);
    ctx.lineTo(danX + 2, danY + danH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 三层金属浮雕框（暗外轮廓 + 暖金中框 + 高光内框）
    drawDanShield(danX, danY, danW, danH, 9);
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = danPal[3];
    ctx.stroke();
    drawDanShield(danX + 3, danY + 2.5, danW - 6, danH - 5, 7.5);
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = danPal[4];
    ctx.stroke();

    // 左右徽章金铆钉菱形
    drawDiamond(ctx, danX + 19, nameY, 4.0, danPal[4]);
    drawDiamond(ctx, danX + danW - 19, nameY, 4.0, danPal[4]);

    ctx.save();
    ctx.font = '900 24.5px "STKaiti","KaiTi","Microsoft YaHei",serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1.5;
    ctx.lineWidth = 4.6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = danPal[3];
    ctx.strokeText(data.dan.label, danX + danW / 2, nameY + 1);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(data.dan.label, danX + danW / 2, nameY + 1);
    ctx.restore();

    // 第三行：紧贴特写参考图的彩虹外框 B30 + B10 = TOTAL 数据胶囊（紧凑文字）
    const barY = cardY + 140;
    const barH = 36;
    const rbBorder = ctx.createLinearGradient(infoX, barY, infoX + infoW, barY);
    rbBorder.addColorStop(0, '#fb7185');
    rbBorder.addColorStop(0.25, '#fde047');
    rbBorder.addColorStop(0.5, '#6ee7b7');
    rbBorder.addColorStop(0.75, '#7dd3fc');
    rbBorder.addColorStop(1, '#c4b5fd');
    rr(ctx, infoX, barY, infoW, barH, 18);
    ctx.fillStyle = rbBorder;
    ctx.fill();

    rr(ctx, infoX + 3, barY + 3, infoW - 6, barH - 6, 15);
    const barInner = ctx.createLinearGradient(infoX, barY, infoX + infoW, barY);
    barInner.addColorStop(0, '#fef9c3');
    barInner.addColorStop(0.5, '#ffffff');
    barInner.addColorStop(1, '#f0f9ff');
    ctx.fillStyle = barInner;
    ctx.fill();

    ctx.font = `800 20px ${NUM_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1e1b4b';
    ctx.fillText(
        `B30: ${data.b35Rating}  +  B10: ${data.b15Rating}  =  ${data.totalRating}`,
        infoX + infoW / 2, barY + barH / 2 + 1
    );

    return topY + headerH;
}

/**
 * 英语类课程画像：1~6 级数字 + 题材图案
 *  英语 1/2 → 1/2 ｜ 交互实用英语 → 3 ｜ 交互综合英语 → 4 ｜ 学术读写 → 5 ｜ 学术听说 → 6
 *  其余：写作 / 翻译 / 听说 / 考试 / 二外 / 文学 / 商务科技 / 通用
 */
function detectEngProfile(name) {
    const n = String(name || '');
    const LV = {
        1: { theme: ['#0c4a6e', '#38bdf8'], motif: 'tiles' },
        2: { theme: ['#065f46', '#34d399'], motif: 'tiles' },
        3: { theme: ['#9a3412', '#fb923c'], motif: 'bubble1' },
        4: { theme: ['#9d174d', '#f472b6'], motif: 'bubble2' },
        5: { theme: ['#3730a3', '#818cf8'], motif: 'paper' },
        6: { theme: ['#155e75', '#22d3ee'], motif: 'phones' },
    };
    const lv = (level, tag) => ({ level, tag, glyph: '', ...LV[level] });
    if (/学术.{0,4}(读写|写作)/.test(n)) return lv(5, 'ACADEMIC');
    if (/学术.{0,4}(听说|口语|听力)/.test(n)) return lv(6, 'ACADEMIC');
    if (/交互综合/.test(n)) return lv(4, 'INTERACT');
    if (/交互实用/.test(n)) return lv(3, 'INTERACT');
    if (/雅思|托福|四级|六级|考研英语/.test(n)) return { level: 0, theme: ['#14532d', '#a3e635'], motif: 'ticket', glyph: /四级/.test(n) ? 'CET4' : /六级/.test(n) ? 'CET6' : /雅思/.test(n) ? 'IELTS' : 'TOEFL', tag: 'EXAM' };
    const dm = n.match(/英语\s*[（(]?\s*([1-6]|[一二三四五六]|[ⅠⅡⅢⅣⅤⅥ])\s*[)）]?/);
    if (dm) {
        const t = dm[1];
        const map = { '一': 1, '二': 2, '三': 3, '四': 4, '五': 5, '六': 6, 'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6 };
        const level = Number(t) || map[t];
        if (LV[level]) return lv(level, 'ENGLISH');
    }
    const other = (theme, motif, glyph, tag) => ({ level: 0, theme, motif, glyph, tag });
    if (/翻译/.test(n)) return other(['#78350f', '#fbbf24'], 'swap', '文A', 'TRANS');
    if (/写作/.test(n)) return other(['#7c2d12', '#fdba74'], 'pen', 'Wr', 'WRITING');
    if (/口语|演讲|听说|听力/.test(n)) return other(['#7f1d1d', '#fb7185'], 'phones', 'Hi', 'SPEAK');
    if (/雅思|托福|四级|六级|考研英语/.test(n)) return other(['#14532d', '#a3e635'], 'ticket', /四级/.test(n) ? 'CET4' : /六级/.test(n) ? 'CET6' : /雅思/.test(n) ? 'IELTS' : 'TOEFL', 'EXAM');
    if (/日语/.test(n)) return other(['#9f1239', '#fda4af'], 'bubble1', 'あ', 'JAPANESE');
    if (/德语/.test(n)) return other(['#1f2937', '#f59e0b'], 'bubble1', 'ß', 'GERMAN');
    if (/法语/.test(n)) return other(['#1e3a8a', '#f87171'], 'bubble1', 'é', 'FRENCH');
    if (/俄语/.test(n)) return other(['#1e40af', '#e11d48'], 'bubble1', 'Ж', 'RUSSIAN');
    if (/韩语/.test(n)) return other(['#0f766e', '#f9a8d4'], 'bubble1', '한', 'KOREAN');
    if (/西班牙/.test(n)) return other(['#b91c1c', '#fbbf24'], 'bubble1', 'ñ', 'SPANISH');
    if (/文学/.test(n)) return other(['#44403c', '#a8a29e'], 'book', 'Lit', 'LITERATURE');
    if (/商务|科技|专业英语|行业/.test(n)) return other(['#1e293b', '#64748b'], 'paper', 'Biz', 'ESP');
    return other(['#831843', '#ec4899'], 'globe', 'Aa', 'ENGLISH');
}

function drawJacket(ctx, x, y, size, course) {
    // 按学科性质采用完全不同的视觉载体：书本（理论/人文）· 终端窗口（编程）· CAD蓝图（机械/制图）· 烧瓶（化学/实验）· 运动徽章（体育/军训）· 原子仪盘（物理）
    const pal = JACKET_PALETTES[course.meta?.icon] || JACKET_PALETTES.general;
    const iconKey = course.meta?.icon || 'general';
    const nameStr = String(course.courseName || '');

    ctx.save();
    rr(ctx, x, y, size, size, 9);
    ctx.clip();

    // — 1) 体育 / 军训：按 4 学期区分配色与标识（绝对不是书！） —
    if (iconKey === 'pe') {
        const isMil = /军训|军事/.test(nameStr);
        // 提取体育学期序号 1–4（支持 1/2/3/4、一/二/三/四、Ⅰ/Ⅱ/Ⅲ/Ⅳ、I/II/III/IV）
        const detectPeTerm = () => {
            if (/[(（\s]*(4|四|Ⅳ|IV)[)）\s]*$/i.test(nameStr) || /(4|四|Ⅳ|IV)/.test(nameStr.replace(/.*?体育/, ''))) return 4;
            if (/[(（\s]*(3|三|Ⅲ|III)[)）\s]*$/i.test(nameStr) || /(3|三|Ⅲ|III)/.test(nameStr.replace(/.*?体育/, ''))) return 3;
            if (/[(（\s]*(2|二|Ⅱ|II)[)）\s]*$/i.test(nameStr) || /(2|二|Ⅱ|II)/.test(nameStr.replace(/.*?体育/, ''))) return 2;
            if (/[(（\s]*(1|一|Ⅰ|I)[)）\s]*$/i.test(nameStr) || /(1|一|Ⅰ|I)/.test(nameStr.replace(/.*?体育/, ''))) return 1;
            const m = String(course.termShort || '').match(/(\d+)-(\d+)/);
            if (m) return ((Number(m[1]) * 2 + Number(m[2])) % 4) + 1;
            return 1;
        };
        const peTerm = isMil ? 0 : detectPeTerm();
        const peThemes = {
            1: { c1: '#0369a1', c2: '#06b6d4', ring: '#fde047', glyph: '#0284c7', sym: 'I',   label: 'PE · I' },
            2: { c1: '#047857', c2: '#10b981', ring: '#bef264', glyph: '#059669', sym: 'II',  label: 'PE · II' },
            3: { c1: '#c2410c', c2: '#f59e0b', ring: '#fef08a', glyph: '#d97706', sym: 'III', label: 'PE · III' },
            4: { c1: '#4338ca', c2: '#a855f7', ring: '#f9a8d4', glyph: '#7c3aed', sym: 'IV',  label: 'PE · IV' },
        };
        const pt = peThemes[peTerm] || peThemes[1];

        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        if (isMil) { bg.addColorStop(0, '#14532d'); bg.addColorStop(1, '#3f6212'); }
        else { bg.addColorStop(0, pt.c1); bg.addColorStop(1, pt.c2); }
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);

        // 按学期切换不同的球场背景几何纹路
        if (isMil || peTerm === 1) {
            ctx.fillStyle = 'rgba(255,255,255,0.14)';
            for (let i = -2; i < 6; i++) {
                ctx.beginPath();
                ctx.moveTo(x + i * 18, y + size);
                ctx.lineTo(x + i * 18 + 9, y + size);
                ctx.lineTo(x + i * 18 + 38, y);
                ctx.lineTo(x + i * 18 + 29, y);
                ctx.closePath();
                ctx.fill();
            }
        } else if (peTerm === 2) {
            ctx.strokeStyle = 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 4;
            for (let i = 0; i < 4; i++) {
                const yy = y + 14 + i * 22;
                ctx.beginPath();
                ctx.moveTo(x, yy + 10);
                ctx.lineTo(x + size / 2, yy - 6);
                ctx.lineTo(x + size, yy + 10);
                ctx.stroke();
            }
        } else if (peTerm === 3) {
            ctx.strokeStyle = 'rgba(255,255,255,0.18)';
            ctx.lineWidth = 3;
            for (const rrR of [22, 34, 46]) {
                ctx.beginPath();
                ctx.arc(x + size / 2, y + size * 0.44, rrR, 0, Math.PI * 2);
                ctx.stroke();
            }
        } else {
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 2;
            for (let i = -size; i < size * 2; i += 18) {
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i - size, y + size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + size, y + size); ctx.stroke();
            }
        }

        // 中心奖牌 / 盾牌
        const cx = x + size / 2;
        const cy = y + size * 0.44;
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.34)';
        ctx.shadowBlur = 7;
        ctx.beginPath();
        if (isMil) {
            ctx.moveTo(cx, cy - 26);
            ctx.lineTo(cx + 22, cy - 16);
            ctx.lineTo(cx + 19, cy + 8);
            ctx.lineTo(cx, cy + 26);
            ctx.lineTo(cx - 19, cy + 8);
            ctx.lineTo(cx - 22, cy - 16);
            ctx.closePath();
            ctx.fillStyle = '#eab308';
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = '#fef9c3';
            ctx.stroke();
        } else {
            ctx.arc(cx, cy, 24, 0, Math.PI * 2);
            ctx.fillStyle = '#f8fafc';
            ctx.fill();
            ctx.lineWidth = 3.2;
            ctx.strokeStyle = pt.ring;
            ctx.stroke();
        }
        ctx.restore();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        if (isMil) {
            ctx.font = '900 24px "Segoe UI Symbol","Segoe UI",sans-serif';
            ctx.fillStyle = '#991b1b';
            ctx.fillText('★', cx, cy + 1);
        } else {
            ctx.font = `900 ${peTerm === 3 ? '19' : '21'}px "Barlow","Segoe UI",sans-serif`;
            ctx.fillStyle = pt.glyph;
            ctx.fillText(pt.sym, cx, cy + 1);
        }

        // 底部标签
        rr(ctx, x + 12, y + size - 20, size - 24, 15, 7.5);
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fill();
        ctx.font = '800 9.5px "Segoe UI",sans-serif';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(isMil ? 'MILT' : pt.label, cx, y + size - 12);
    }
    // — 2) 编程 / 计算机：细分 AI神经网络 / 数据库 / 网络拓扑 / OS系统架构 / 代码终端 —
    else if (iconKey === 'cs') {
        const isAi = /人工智能|机器学习|深度学习|神经网络|图像处理|机器视觉|模式识别/.test(nameStr);
        const isDb = /数据库|SQL|大数据|云计算|数据挖掘/.test(nameStr);
        const isNet = /网络|信息安全|密码学|区块链/.test(nameStr);
        const isSys = /操作系统|编译|计算机组成|体系结构/.test(nameStr);

        if (isAi) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#3b0764');
            bg.addColorStop(1, '#be185d');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const layers = [[x + 18, [24, 48, 72]], [x + size / 2, [18, 38, 58, 78]], [x + size - 18, [32, 64]]];
            ctx.strokeStyle = 'rgba(249,168,212,0.42)';
            ctx.lineWidth = 1.2;
            for (let l = 0; l < layers.length - 1; l++) {
                for (const y1 of layers[l][1]) {
                    for (const y2 of layers[l + 1][1]) {
                        ctx.beginPath(); ctx.moveTo(layers[l][0], y + y1); ctx.lineTo(layers[l + 1][0], y + y2); ctx.stroke();
                    }
                }
            }
            layers.forEach(([lx, ys], li) => {
                ys.forEach((yy) => {
                    ctx.fillStyle = li === 1 ? '#fde047' : '#ffffff';
                    ctx.beginPath(); ctx.arc(lx, y + yy, 4.6, 0, Math.PI * 2); ctx.fill();
                });
            });
        } else if (isDb) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#064e3b');
            bg.addColorStop(1, '#0284c7');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const cx = x + size / 2;
            for (const oy of [62, 44, 26]) {
                ctx.fillStyle = oy === 26 ? '#67e8f9' : 'rgba(165,243,252,0.75)';
                ctx.strokeStyle = '#0f172a';
                ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.ellipse(cx, y + oy + 12, 26, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
                ctx.fillRect(cx - 26, y + oy, 52, 12);
                ctx.beginPath(); ctx.ellipse(cx, y + oy, 26, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            }
        } else if (isNet) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#0f172a');
            bg.addColorStop(1, '#1d4ed8');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const pts = [[20, 26], [size - 20, 22], [size / 2, size / 2], [22, size - 22], [size - 22, size - 20]];
            ctx.strokeStyle = '#7dd3fc';
            ctx.lineWidth = 1.8;
            for (const [px, py] of pts) {
                ctx.beginPath(); ctx.moveTo(x + size / 2, y + size / 2); ctx.lineTo(x + px, y + py); ctx.stroke();
            }
            ctx.beginPath(); ctx.moveTo(x + pts[0][0], y + pts[0][1]); ctx.lineTo(x + pts[1][0], y + pts[1][1]); ctx.lineTo(x + pts[4][0], y + pts[4][1]); ctx.stroke();
            pts.forEach(([px, py], i) => {
                ctx.fillStyle = i === 2 ? '#fde047' : '#ffffff';
                ctx.beginPath(); ctx.arc(x + px, y + py, i === 2 ? 7 : 5, 0, Math.PI * 2); ctx.fill();
            });
        } else if (isSys) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#1e1b4b');
            bg.addColorStop(1, '#475569');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const bars = [['APP', '#38bdf8', 18], ['OS', '#a855f7', 38], ['ISA', '#fbbf24', 58], ['HW', '#fb7185', 74]];
            bars.forEach(([lbl, col, yy]) => {
                rr(ctx, x + 14, y + yy, size - 28, 13, 3.5);
                ctx.fillStyle = col;
                ctx.fill();
                ctx.font = '900 8.5px "Barlow",sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillStyle = '#0f172a';
                ctx.fillText(lbl, x + size / 2, y + yy + 7);
            });
        } else {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#0f172a');
            bg.addColorStop(1, '#312e81');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);

            const wx = x + 6;
            const wy = y + 9;
            const ww = size - 12;
            const wh = size - 18;
            rr(ctx, wx, wy, ww, wh, 6);
            ctx.fillStyle = '#1e1b2e';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#6366f1';
            ctx.stroke();

            // 标题栏三圆点
            ctx.fillStyle = 'rgba(255,255,255,0.08)';
            ctx.fillRect(wx + 1, wy + 1, ww - 2, 13);
            for (const [ox, col] of [[10, '#fb7185'], [19, '#fde047'], [28, '#4ade80']]) {
                ctx.beginPath(); ctx.arc(wx + ox, wy + 7.5, 2.6, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
            }
            // 语法高亮代码条
            const rows = [[8, 0.52, '#f472b6'], [8, 0.72, '#38bdf8'], [14, 0.44, '#fde047'], [14, 0.60, '#4ade80'], [8, 0.34, '#fb923c']];
            rows.forEach(([lx, lw, col], i) => {
                ctx.fillStyle = col;
                ctx.fillRect(wx + lx, wy + 20 + i * 9, ww * lw, 4);
            });
            ctx.font = '900 13px "Consolas",monospace';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#f8fafc';
            ctx.fillText('>_', wx + ww - 8, wy + wh - 11);
        }
    }
    // — 3) 化学：锥形烧瓶；通用实习/实践（如工程认识实习/生产实习/毕业实习）：工程任务夹板 + 扳手徽章 —
    else if (iconKey === 'lab') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#0f766e');
        bg.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        // 工程记录夹板
        rr(ctx, x + 18, y + 18, size - 36, size - 30, 6);
        ctx.fillStyle = '#f8fafc';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#94a3b8';
        ctx.stroke();
        // 顶部夹扣
        rr(ctx, x + size / 2 - 12, y + 12, 24, 10, 4);
        ctx.fillStyle = '#f59e0b';
        ctx.fill();
        // 任务清单勾选条
        ctx.fillStyle = '#0d9488';
        ctx.fillRect(x + 26, y + 32, 6, 6);
        ctx.fillRect(x + 26, y + 46, 6, 6);
        ctx.fillRect(x + 26, y + 60, 6, 6);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(x + 36, y + 33, size - 64, 4);
        ctx.fillRect(x + 36, y + 47, size - 68, 4);
        ctx.fillRect(x + 36, y + 61, size - 72, 4);
    }
    else if (iconKey === 'chem') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#042f2e');
        bg.addColorStop(1, '#0d9488');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);

        const cx = x + size / 2;
        // 烧瓶轮廓
        const drawFlask = () => {
            ctx.beginPath();
            ctx.moveTo(cx - 8, y + 14);
            ctx.lineTo(cx + 8, y + 14);
            ctx.lineTo(cx + 8, y + 32);
            ctx.lineTo(cx + 28, y + 72);
            ctx.quadraticCurveTo(cx + 30, y + 80, cx + 22, y + 80);
            ctx.lineTo(cx - 22, y + 80);
            ctx.quadraticCurveTo(cx - 30, y + 80, cx - 28, y + 72);
            ctx.lineTo(cx - 8, y + 32);
            ctx.closePath();
        };
        ctx.save();
        drawFlask();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fill();
        ctx.clip();
        // 液体层
        const liqG = ctx.createLinearGradient(cx, y + 48, cx, y + 82);
        liqG.addColorStop(0, '#5eead4');
        liqG.addColorStop(1, '#0284c7');
        ctx.fillStyle = liqG;
        ctx.fillRect(x, y + 50, size, 36);
        ctx.restore();
        drawFlask();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#e0f2fe';
        ctx.stroke();

        // 升腾气泡
        ctx.fillStyle = '#fef08a';
        for (const [bx, by, br] of [[cx - 7, y + 60, 3.2], [cx + 8, y + 66, 2.5], [cx + 1, y + 42, 2.8], [cx - 3, y + 26, 2.2]]) {
            ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
        }
    }
    // — 4) 机械 / 热工 / 流体 / 材料 / 工程力学 / 工程制图：各独立图腾 —
    else if (iconKey === 'mech') {
        const isThermo = /热力学|传热|热工|制冷|燃烧/.test(nameStr);
        const isFluid = /流体/.test(nameStr);
        const isMat = /工程材料|材料科学|金属|合金/.test(nameStr);
        const isEngMech = /力学/.test(nameStr);
        if (isThermo) {
            // 热力学/传热学：绯红琥珀热辐射波 + 温度计 ΔT
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#7f1d1d');
            bg.addColorStop(0.55, '#ea580c');
            bg.addColorStop(1, '#f59e0b');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            // 升腾热浪曲线
            ctx.strokeStyle = 'rgba(254,240,138,0.65)';
            ctx.lineWidth = 2.4;
            for (const ox of [20, 36, 52]) {
                ctx.beginPath();
                ctx.moveTo(x + ox, y + size - 14);
                ctx.bezierCurveTo(x + ox - 8, y + size * 0.62, x + ox + 8, y + size * 0.36, x + ox, y + 16);
                ctx.stroke();
            }
            // 右侧玻璃温度计
            const tx = x + size - 24;
            rr(ctx, tx - 4.5, y + 16, 9, 44, 4.5);
            ctx.fillStyle = '#fef3c7';
            ctx.fill();
            ctx.fillStyle = '#dc2626';
            rr(ctx, tx - 2.5, y + 32, 5, 28, 2.5);
            ctx.fill();
            ctx.beginPath(); ctx.arc(tx, y + 64, 9, 0, Math.PI * 2); ctx.fillStyle = '#fef3c7'; ctx.fill();
            ctx.beginPath(); ctx.arc(tx, y + 64, 6.2, 0, Math.PI * 2); ctx.fillStyle = '#dc2626'; ctx.fill();
            ctx.font = 'italic 900 13px "Barlow",sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('ΔT', x + 10, y + 20);
        } else if (isFluid) {
            // 流体力学：深海蓝风洞流线图
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#0c4a6e');
            bg.addColorStop(1, '#0284c7');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(186,230,253,0.72)';
            ctx.lineWidth = 2.2;
            for (let i = 0; i < 4; i++) {
                const yy = y + 20 + i * 16;
                ctx.beginPath();
                ctx.moveTo(x + 6, yy);
                ctx.bezierCurveTo(x + size * 0.35, yy - (i < 2 ? 14 : -14), x + size * 0.65, yy + (i < 2 ? -6 : 6), x + size - 6, yy);
                ctx.stroke();
            }
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(x + size * 0.42, y + size * 0.48, 11, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.8;
            ctx.stroke();
        } else if (isMat) {
            // 工程材料：青银六角晶格点阵
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#134e4a');
            bg.addColorStop(1, '#334155');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(153,246,228,0.55)';
            ctx.lineWidth = 1.6;
            const hexPts = [];
            for (let i = 0; i < 6; i++) {
                const a = (i * Math.PI) / 3 - Math.PI / 6;
                hexPts.push([x + size / 2 + Math.cos(a) * 26, y + size / 2 + Math.sin(a) * 26]);
            }
            ctx.beginPath();
            hexPts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py));
            ctx.closePath();
            ctx.stroke();
            hexPts.forEach(([px, py]) => {
                ctx.beginPath(); ctx.moveTo(x + size / 2, y + size / 2); ctx.lineTo(px, py); ctx.stroke();
                ctx.fillStyle = '#99f6e4';
                ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI * 2); ctx.fill();
            });
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(x + size / 2, y + size / 2, 6, 0, Math.PI * 2); ctx.fill();
        } else if (isEngMech) {
            // 理论力学/材料力学/工程力学/工程热力学：暗钢蓝受力分析简支梁 + 矢量箭头
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(148,163,184,0.22)';
            ctx.lineWidth = 0.8;
            for (let i = 10; i < size; i += 12) {
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + size, y + i); ctx.stroke();
            }
            // 简支梁主体
            const beamY = y + size * 0.56;
            ctx.fillStyle = '#94a3b8';
            ctx.fillRect(x + 12, beamY - 4, size - 24, 8);
            // 左右支座三角
            ctx.fillStyle = '#e2e8f0';
            ctx.beginPath(); ctx.moveTo(x + 20, beamY + 4); ctx.lineTo(x + 13, beamY + 18); ctx.lineTo(x + 27, beamY + 18); ctx.closePath(); ctx.fill();
            ctx.beginPath(); ctx.moveTo(x + size - 20, beamY + 4); ctx.lineTo(x + size - 27, beamY + 18); ctx.lineTo(x + size - 13, beamY + 18); ctx.closePath(); ctx.fill();
            // 集中载荷向下矢量 F
            ctx.strokeStyle = '#fb7185';
            ctx.lineWidth = 3;
            const fx = x + size * 0.5;
            ctx.beginPath(); ctx.moveTo(fx, y + 16); ctx.lineTo(fx, beamY - 6); ctx.stroke();
            ctx.fillStyle = '#fb7185';
            ctx.beginPath(); ctx.moveTo(fx, beamY - 4); ctx.lineTo(fx - 7, beamY - 14); ctx.lineTo(fx + 7, beamY - 14); ctx.closePath(); ctx.fill();
            ctx.font = 'italic 900 13px "Barlow",sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#fde047';
            ctx.fillText('F', fx + 8, y + 26);
        } else {
            ctx.fillStyle = '#1e3a8a';
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(186,230,253,0.22)';
            ctx.lineWidth = 0.8;
            for (let i = 10; i < size; i += 10) {
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + size, y + i); ctx.stroke();
            }
            const cx = x + size * 0.52;
            const cy = y + size * 0.48;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 6;
            ctx.setLineDash([6, 4]);
            ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            ctx.lineWidth = 2.4;
            ctx.strokeStyle = '#ffffff';
            ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
            // 三角尺装饰
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(x + 8, y + size - 8);
            ctx.lineTo(x + 36, y + size - 8);
            ctx.lineTo(x + 8, y + size - 36);
            ctx.closePath();
            ctx.stroke();
        }
    }
    // — 4.8) 光电/光学/仪器：暗场光学棱镜 + 激光色散彩虹光谱 —
    else if (iconKey === 'optic') {
        const bg = ctx.createRadialGradient(x + size * 0.45, y + size * 0.48, 6, x + size / 2, y + size / 2, size * 0.78);
        bg.addColorStop(0, '#312e81');
        bg.addColorStop(1, '#090d1f');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);

        // 入射白金光束
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.lineWidth = 3.2;
        ctx.shadowColor = '#bae6fd';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + size * 0.62);
        ctx.lineTo(x + size * 0.36, y + size * 0.48);
        ctx.stroke();
        ctx.restore();

        // 右侧色散彩虹光束
        const specCols = ['#fb7185', '#fbbf24', '#4ade80', '#38bdf8', '#c084fc'];
        specCols.forEach((col, i) => {
            ctx.save();
            ctx.strokeStyle = col;
            ctx.globalAlpha = 0.88;
            ctx.lineWidth = 3.2;
            ctx.beginPath();
            ctx.moveTo(x + size * 0.56, y + size * 0.46 + i * 2.2);
            ctx.lineTo(x + size + 2, y + size * 0.24 + i * 11.5);
            ctx.stroke();
            ctx.restore();
        });

        // 三棱镜玻璃主体
        const cx = x + size * 0.46;
        ctx.beginPath();
        ctx.moveTo(cx, y + 18);
        ctx.lineTo(cx + 28, y + size - 20);
        ctx.lineTo(cx - 28, y + size - 20);
        ctx.closePath();
        const pg = ctx.createLinearGradient(cx - 24, y + 20, cx + 24, y + size - 20);
        pg.addColorStop(0, 'rgba(224,242,254,0.48)');
        pg.addColorStop(0.5, 'rgba(165,243,252,0.18)');
        pg.addColorStop(1, 'rgba(244,114,182,0.34)');
        ctx.fillStyle = pg;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = '#e0f2fe';
        ctx.stroke();

        // 棱镜内高光边
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, y + 22);
        ctx.lineTo(cx - 18, y + size - 24);
        ctx.stroke();

        // 底部角标
        rr(ctx, x + 16, y + size - 19, size - 32, 14, 7);
        ctx.fillStyle = 'rgba(0,0,0,0.46)';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '800 9px "Barlow","Segoe UI",sans-serif';
        ctx.fillStyle = '#bae6fd';
        ctx.fillText('OPTICS', x + size / 2, y + size - 11.5);
    }
    // — 5) 大学物理：区分 电磁波（正交 E/B 波）与 量子/大学物理（原子轨道） —
    else if (iconKey === 'physics') {
        const isEm = /电磁|电动力/.test(nameStr);
        if (isEm) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(x, y, size, size);
            const my = y + size / 2;
            ctx.strokeStyle = 'rgba(255,255,255,0.4)';
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(x + 6, my); ctx.lineTo(x + size - 6, my); ctx.stroke();
            // E 场波（粉红）
            ctx.strokeStyle = '#f472b6';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let i = 0; i <= size - 12; i += 2) {
                const yy = my - Math.sin((i / (size - 12)) * Math.PI * 4) * 24;
                if (i === 0) ctx.moveTo(x + 6 + i, yy); else ctx.lineTo(x + 6 + i, yy);
            }
            ctx.stroke();
            // B 场波（天蓝，相位/视角偏移）
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            for (let i = 0; i <= size - 12; i += 2) {
                const yy = my + Math.sin((i / (size - 12)) * Math.PI * 4) * 14;
                if (i === 0) ctx.moveTo(x + 6 + i, yy); else ctx.lineTo(x + 6 + i, yy);
            }
            ctx.stroke();
            ctx.font = 'italic 900 11px "Barlow",sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#f472b6'; ctx.fillText('E', x + 10, y + 18);
            ctx.fillStyle = '#38bdf8'; ctx.fillText('B', x + 22, y + 18);
        } else {
            const bg = ctx.createRadialGradient(x + size / 2, y + size / 2, 4, x + size / 2, y + size / 2, size * 0.72);
            bg.addColorStop(0, '#5b21b6');
            bg.addColorStop(1, '#1e1b4b');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);

            const cx = x + size / 2;
            const cy = y + size / 2;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.strokeStyle = '#c4b5fd';
            ctx.lineWidth = 2;
            for (const ang of [0, Math.PI / 3, -Math.PI / 3]) {
                ctx.save();
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.ellipse(0, 0, size * 0.36, size * 0.13, 0, 0, Math.PI * 2);
                ctx.stroke();
                ctx.restore();
            }
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath(); ctx.arc(size * 0.28, -size * 0.08, 3.2, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }
    }
    // — 5.2) 电子/电路/信号/控制：区分 信号示波器 / 控制阶跃响应 / PCB电路芯片 —
    else if (iconKey === 'ee') {
        const isSig = /信号|通信|信息论|高频|微波|天线/.test(nameStr);
        const isCtrl = /控制/.test(nameStr);
        if (isSig) {
            ctx.fillStyle = '#042f2e';
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(45,212,191,0.22)';
            ctx.lineWidth = 0.8;
            for (let i = 12; i < size; i += 14) {
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + size, y + i); ctx.stroke();
            }
            ctx.strokeStyle = '#2dd4bf';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            for (let i = 0; i <= size - 10; i += 2) {
                const env = Math.sin((i / (size - 10)) * Math.PI);
                const yy = y + size / 2 - Math.sin((i / (size - 10)) * Math.PI * 8) * 24 * (0.45 + env * 0.55);
                if (i === 0) ctx.moveTo(x + 5 + i, yy); else ctx.lineTo(x + 5 + i, yy);
            }
            ctx.stroke();
        } else if (isCtrl) {
            ctx.fillStyle = '#172554';
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(147,197,253,0.45)';
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(x + 10, y + 32); ctx.lineTo(x + size - 10, y + 32); ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(x + 10, y + size - 14);
            ctx.bezierCurveTo(x + 26, y + 6, x + 44, y + 48, x + size - 10, y + 32);
            ctx.stroke();
            ctx.font = '800 9.5px "Barlow",sans-serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = '#fde047';
            ctx.fillText('PID', x + size - 10, y + 18);
        } else {
            ctx.fillStyle = '#064e3b';
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(110,231,183,0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(x + 6, y + 22); ctx.lineTo(x + 28, y + 22); ctx.lineTo(x + 36, y + 30);
            ctx.moveTo(x + 6, y + 66); ctx.lineTo(x + 26, y + 66); ctx.lineTo(x + 34, y + 58);
            ctx.moveTo(x + size - 6, y + 30); ctx.lineTo(x + size - 26, y + 30);
            ctx.moveTo(x + size - 6, y + 62); ctx.lineTo(x + size - 28, y + 62);
            ctx.stroke();
            rr(ctx, x + 24, y + 24, size - 48, size - 48, 5);
            ctx.fillStyle = '#0f172a';
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#fde047';
            ctx.stroke();
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = '900 20px "Segoe UI Symbol",sans-serif';
            ctx.fillStyle = '#fde047';
            ctx.fillText('⚡', x + size / 2, y + size / 2 + 1);
        }
    }
    // — 5.3) 经管/金融/会计：柱状 K 线数据面板 —
    else if (iconKey === 'econ') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#1e293b');
        bg.addColorStop(1, '#451a03');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        const bars = [22, 36, 28, 48, 60];
        bars.forEach((bh, i) => {
            const bx = x + 12 + i * 14;
            const by = y + size - 18 - bh;
            ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#fbbf24';
            rr(ctx, bx, by, 9, bh, 2);
            ctx.fill();
        });
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x + 12, y + size - 34);
        ctx.lineTo(x + 30, y + size - 52);
        ctx.lineTo(x + 52, y + size - 42);
        ctx.lineTo(x + size - 14, y + 18);
        ctx.stroke();
    }
    // — 5.4) 生物/医学：双螺旋 DNA 图标 —
    else if (iconKey === 'bio') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#065f46');
        bg.addColorStop(1, '#0284c7');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        for (let i = 0; i < 6; i++) {
            const yy = y + 16 + i * 11;
            const dx = Math.sin(i * 0.9) * 18;
            ctx.strokeStyle = 'rgba(255,255,255,0.45)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(x + size / 2 - dx, yy); ctx.lineTo(x + size / 2 + dx, yy); ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.beginPath(); ctx.arc(x + size / 2 - dx, yy, 3.6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#a7f3d0';
            ctx.beginPath(); ctx.arc(x + size / 2 + dx, yy, 3.6, 0, Math.PI * 2); ctx.fill();
        }
    }
    // — 6) 数学细分：高数抛物线 / 线代矩阵 / 概率正态分布 / 复变·离散 —
    else if (iconKey === 'math') {
        const isLin = /线性代数|矩阵/.test(nameStr);
        const isProb = /概率|统计/.test(nameStr);
        const isPart2 = /\(2\)|（2）|下|II|Ⅱ/.test(nameStr);
        if (isLin) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#312e81');
            bg.addColorStop(1, '#0891b2');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            // 矩阵方括号 + 3x3 元素点
            ctx.strokeStyle = '#e0f2fe';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x + 24, y + 18); ctx.lineTo(x + 16, y + 18); ctx.lineTo(x + 16, y + size - 18); ctx.lineTo(x + 24, y + size - 18);
            ctx.moveTo(x + size - 24, y + 18); ctx.lineTo(x + size - 16, y + 18); ctx.lineTo(x + size - 16, y + size - 18); ctx.lineTo(x + size - 24, y + size - 18);
            ctx.stroke();
            for (let r = 0; r < 3; r++) {
                for (let c = 0; c < 3; c++) {
                    const px = x + 31 + c * 15;
                    const py = y + 29 + r * 15;
                    ctx.fillStyle = r === c ? '#fde047' : 'rgba(186,230,253,0.72)';
                    ctx.beginPath(); ctx.arc(px, py, r === c ? 4.8 : 3.4, 0, Math.PI * 2); ctx.fill();
                }
            }
            ctx.font = '800 10px "Barlow",sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = '#a5f3fc';
            ctx.fillText('det(A)', x + size / 2, y + size - 10);
        } else if (isProb) {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#0f766e');
            bg.addColorStop(1, '#4f46e5');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            // 柱状直方图
            const hs = [12, 24, 42, 42, 24, 12];
            hs.forEach((bh, i) => {
                ctx.fillStyle = 'rgba(167,243,208,0.45)';
                ctx.fillRect(x + 12 + i * 11, y + size - 18 - bh, 8, bh);
            });
            // 正态钟形曲线
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.moveTo(x + 8, y + size - 18);
            ctx.bezierCurveTo(x + 28, y + size - 18, x + 32, y + 18, x + size / 2, y + 18);
            ctx.bezierCurveTo(x + size - 32, y + 18, x + size - 28, y + size - 18, x + size - 8, y + size - 18);
            ctx.stroke();
            ctx.font = 'italic 900 14px Georgia,serif';
            ctx.textAlign = 'right';
            ctx.fillStyle = '#fde047';
            ctx.fillText('σ', x + size - 12, y + 22);
        } else {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, isPart2 ? '#3730a3' : '#1e3a8a');
            bg.addColorStop(1, isPart2 ? '#0ea5e9' : '#2563eb');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            ctx.strokeStyle = 'rgba(191,219,254,0.22)';
            ctx.lineWidth = 1;
            for (let i = 12; i < size; i += 14) {
                ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + size); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + size, y + i); ctx.stroke();
            }
            const ox = x + size * 0.5;
            const oy = y + size * 0.68;
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(x + 8, oy); ctx.lineTo(x + size - 8, oy);
            ctx.moveTo(ox, y + size - 8); ctx.lineTo(ox, y + 10);
            ctx.stroke();
            ctx.strokeStyle = isPart2 ? '#67e8f9' : '#fde047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            if (isPart2) {
                ctx.moveTo(x + 10, oy);
                ctx.bezierCurveTo(x + 26, y + 16, x + size - 26, y + size - 10, x + size - 10, y + 26);
            } else {
                ctx.moveTo(x + 14, y + 22);
                ctx.quadraticCurveTo(ox, oy + 14, x + size - 14, y + 22);
            }
            ctx.stroke();
            ctx.font = 'italic 900 22px Georgia,serif';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'top';
            ctx.fillStyle = isPart2 ? '#fde047' : '#bae6fd';
            ctx.fillText(isPart2 ? '∬' : '∫', x + 10, y + 8);
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(ox, oy - 3, 4, 0, Math.PI * 2); ctx.fill();
        }
    }
    // — 7) 外语：按「英语 1~6 级」数字 + 分科题材区分（交互实用/交互综合/学术读写/听说/写作/翻译/二外/考试…） —
    else if (iconKey === 'eng') {
        const prof = detectEngProfile(nameStr);
        const th = prof.theme;
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, th[0]);
        bg.addColorStop(1, th[1]);
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        // 斜向光带 + 点阵
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath();
        ctx.moveTo(x + size * 0.45, y); ctx.lineTo(x + size * 0.8, y);
        ctx.lineTo(x + size * 0.35, y + size); ctx.lineTo(x, y + size);
        ctx.lineTo(x, y + size * 0.7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
            ctx.beginPath(); ctx.arc(x + size * 0.62 + i * 7, y + 9 + j * 7, 1.3, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();

        // 左上：大号斜体数字（英语等级）或题材字形
        ctx.save();
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        const big = prof.level ? size * 0.66 : (String(prof.glyph).length > 2 ? size * 0.30 : size * 0.42);
        ctx.font = `italic 900 ${big}px "Barlow","Segoe UI",sans-serif`;
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(0,0,0,0.28)';
        ctx.lineJoin = 'round';
        const tx = x + size * 0.09;
        const ty = y + size * (prof.level ? 0.60 : 0.50);
        ctx.strokeText(prof.level ? String(prof.level) : prof.glyph, tx, ty);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(prof.level ? String(prof.level) : prof.glyph, tx, ty);
        ctx.restore();

        // 右下：题材图案
        const mx = x + size * 0.70;
        const my = y + size * 0.66;
        const R = size * 0.24;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        const bubble = (bx, by, bw, bh, fill, tailLeft = true) => {
            rr(ctx, bx, by, bw, bh, 7);
            ctx.fillStyle = fill; ctx.fill();
            ctx.beginPath();
            if (tailLeft) { ctx.moveTo(bx + 6, by + bh - 1); ctx.lineTo(bx + 15, by + bh - 1); ctx.lineTo(bx + 5, by + bh + 8); }
            else { ctx.moveTo(bx + bw - 6, by + bh - 1); ctx.lineTo(bx + bw - 15, by + bh - 1); ctx.lineTo(bx + bw - 5, by + bh + 8); }
            ctx.closePath(); ctx.fill();
        };
        const dots = (bx, by, col) => {
            ctx.fillStyle = col;
            for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(bx + i * 7, by, 2, 0, Math.PI * 2); ctx.fill(); }
        };
        switch (prof.motif) {
            case 'tiles': { // 英语 1/2：字母积木
                const tile = (tx2, ty2, ch, rot, col) => {
                    ctx.save(); ctx.translate(tx2, ty2); ctx.rotate(rot);
                    rr(ctx, -13, -13, 26, 26, 5); ctx.fillStyle = '#ffffff'; ctx.fill();
                    ctx.font = '900 19px "Barlow","Segoe UI",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                    ctx.fillStyle = col; ctx.fillText(ch, 0, 1);
                    ctx.restore();
                };
                tile(mx - 8, my + 4, 'A', -0.2, th[0]);
                tile(mx + 16, my + 10, 'B', 0.18, th[1]);
                break;
            }
            case 'bubble1': { // 交互实用：单气泡
                bubble(mx - R, my - R * 0.7, R * 1.9, R * 1.3, '#ffffff', true);
                dots(mx - R * 0.35, my - R * 0.05, th[0]);
                break;
            }
            case 'bubble2': { // 交互综合：双气泡对话
                bubble(mx - R * 1.1, my - R * 0.95, R * 1.5, R * 1.05, 'rgba(255,255,255,0.55)', true);
                bubble(mx - R * 0.2, my - R * 0.15, R * 1.5, R * 1.05, '#ffffff', false);
                dots(mx + R * 0.15, my + R * 0.37, th[0]);
                break;
            }
            case 'paper': { // 学术读写：论文页 + 学位帽
                rr(ctx, mx - R * 0.85, my - R * 0.55, R * 1.5, R * 1.7, 4);
                ctx.fillStyle = '#ffffff'; ctx.fill();
                ctx.strokeStyle = th[0]; ctx.lineWidth = 2;
                for (let i = 0; i < 4; i++) {
                    ctx.beginPath();
                    ctx.moveTo(mx - R * 0.6, my + R * 0.05 + i * 7);
                    ctx.lineTo(mx + R * (i === 3 ? 0.1 : 0.4), my + R * 0.05 + i * 7);
                    ctx.stroke();
                }
                // 学位帽
                ctx.fillStyle = '#fde047';
                ctx.beginPath();
                ctx.moveTo(mx - R * 0.2, my - R * 1.0); ctx.lineTo(mx + R * 0.7, my - R * 0.62);
                ctx.lineTo(mx - R * 0.2, my - R * 0.25); ctx.lineTo(mx - R * 1.1, my - R * 0.62);
                ctx.closePath(); ctx.fill();
                ctx.strokeStyle = '#fde047'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(mx + R * 0.55, my - R * 0.55); ctx.lineTo(mx + R * 0.55, my - R * 0.2); ctx.stroke();
                break;
            }
            case 'phones': { // 听说：耳机 + 声波
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
                ctx.beginPath(); ctx.arc(mx, my + 2, R * 0.9, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
                ctx.fillStyle = '#ffffff';
                rr(ctx, mx - R * 1.05, my + 1, R * 0.5, R * 0.95, 4); ctx.fill();
                rr(ctx, mx + R * 0.55, my + 1, R * 0.5, R * 0.95, 4); ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(mx, my + R * 0.55, R * 0.22, -0.9, 0.9); ctx.stroke();
                ctx.beginPath(); ctx.arc(mx, my + R * 0.55, R * 0.42, -0.9, 0.9); ctx.stroke();
                break;
            }
            case 'pen': { // 写作：铅笔 + 横线
                ctx.save(); ctx.translate(mx, my); ctx.rotate(-0.75);
                ctx.fillStyle = '#ffffff'; rr(ctx, -R * 0.2, -R * 1.0, R * 0.4, R * 1.5, 3); ctx.fill();
                ctx.fillStyle = '#fde047';
                ctx.beginPath(); ctx.moveTo(-R * 0.2, R * 0.5); ctx.lineTo(R * 0.2, R * 0.5); ctx.lineTo(0, R * 0.95); ctx.closePath(); ctx.fill();
                ctx.fillStyle = '#fb7185'; rr(ctx, -R * 0.2, -R * 1.18, R * 0.4, R * 0.2, 3); ctx.fill();
                ctx.restore();
                ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(mx - R * 1.1, my + R * 1.05); ctx.lineTo(mx + R * 1.0, my + R * 1.05); ctx.stroke();
                break;
            }
            case 'swap': { // 翻译：双向箭头
                ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.4;
                ctx.beginPath(); ctx.moveTo(mx - R * 0.95, my - R * 0.2); ctx.lineTo(mx + R * 0.95, my - R * 0.2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx + R * 0.6, my - R * 0.55); ctx.lineTo(mx + R * 0.95, my - R * 0.2); ctx.lineTo(mx + R * 0.6, my + R * 0.15); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx + R * 0.95, my + R * 0.55); ctx.lineTo(mx - R * 0.95, my + R * 0.55); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx - R * 0.6, my + R * 0.2); ctx.lineTo(mx - R * 0.95, my + R * 0.55); ctx.lineTo(mx - R * 0.6, my + R * 0.9); ctx.stroke();
                break;
            }
            case 'ticket': { // 四六级/雅思/托福：准考证
                rr(ctx, mx - R * 1.0, my - R * 0.55, R * 2.0, R * 1.5, 5);
                ctx.fillStyle = '#ffffff'; ctx.fill();
                ctx.fillStyle = th[0]; ctx.fillRect(mx - R * 1.0, my - R * 0.55, R * 2.0, R * 0.38);
                ctx.fillStyle = th[1];
                ctx.beginPath(); ctx.arc(mx + R * 0.45, my + R * 0.42, R * 0.3, 0, Math.PI * 2); ctx.fill();
                ctx.fillStyle = '#ffffff'; ctx.font = '900 11px "Barlow",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
                ctx.fillText('✓', mx + R * 0.45, my + R * 0.43);
                ctx.strokeStyle = th[0]; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(mx - R * 0.8, my + R * 0.3); ctx.lineTo(mx - R * 0.1, my + R * 0.3); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx - R * 0.8, my + R * 0.62); ctx.lineTo(mx - R * 0.3, my + R * 0.62); ctx.stroke();
                break;
            }
            case 'book': { // 文学：翻开的书
                ctx.fillStyle = '#ffffff';
                ctx.beginPath(); ctx.moveTo(mx, my - R * 0.4); ctx.quadraticCurveTo(mx - R * 0.55, my - R * 0.75, mx - R * 1.1, my - R * 0.45);
                ctx.lineTo(mx - R * 1.1, my + R * 0.85); ctx.quadraticCurveTo(mx - R * 0.55, my + R * 0.55, mx, my + R * 0.9); ctx.closePath(); ctx.fill();
                ctx.fillStyle = 'rgba(255,255,255,0.82)';
                ctx.beginPath(); ctx.moveTo(mx, my - R * 0.4); ctx.quadraticCurveTo(mx + R * 0.55, my - R * 0.75, mx + R * 1.1, my - R * 0.45);
                ctx.lineTo(mx + R * 1.1, my + R * 0.85); ctx.quadraticCurveTo(mx + R * 0.55, my + R * 0.55, mx, my + R * 0.9); ctx.closePath(); ctx.fill();
                break;
            }
            default: { // 通用：地球经纬
                ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.arc(mx, my, R, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.ellipse(mx, my, R * 0.45, R, 0, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx - R, my); ctx.lineTo(mx + R, my); ctx.stroke();
            }
        }
        ctx.restore();

        // 左下：小标签
        ctx.save();
        ctx.font = '900 10px "Barlow","Segoe UI",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tagW = ctx.measureText(prof.tag).width + 12;
        rr(ctx, x + 6, y + size - 20, tagW, 14, 7);
        ctx.fillStyle = 'rgba(0,0,0,0.38)';
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(prof.tag, x + 12, y + size - 12.5);
        ctx.restore();
    }
    // — 8) 艺术/美育/影视/音乐：调色盘 + 色点 + 画笔 —
    else if (iconKey === 'art') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#4c1d95');
        bg.addColorStop(1, '#db2777');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        // 调色盘主体
        const cx = x + size * 0.5;
        const cy = y + size * 0.52;
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.ellipse(cx, cy, size * 0.36, size * 0.30, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#7c3aed';
        ctx.beginPath(); ctx.arc(cx + size * 0.16, cy + size * 0.08, 6.5, 0, Math.PI * 2); ctx.fill();
        // 彩色颜料圆点
        const dots = [[-16, -10, '#ef4444'], [-2, -16, '#f59e0b'], [12, -12, '#10b981'], [-18, 6, '#3b82f6']];
        for (const [dx, dy, col] of dots) {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(cx + dx, cy + dy, 5.5, 0, Math.PI * 2); ctx.fill();
        }
        // 斜向画笔
        ctx.strokeStyle = '#92400e';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + size * 0.22, y + size * 0.78);
        ctx.lineTo(x + size * 0.78, y + size * 0.18);
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(x + size * 0.78, y + size * 0.18, 4.5, 0, Math.PI * 2); ctx.fill();
    }
    // — 9) 思政/历史/军事/法治细分：各自独立图腾 —
    else if (iconKey === 'politics') {
        const isMil = /军事理论/.test(nameStr);
        const isLaw = /法治|道德|法律/.test(nameStr);
        const isHist = /史|纲要/.test(nameStr);
        const isPolicy = /形势与政策/.test(nameStr);
        const isP2 = /Ⅱ|II|\(2\)|（2）/.test(nameStr);

        if (isMil) {
            // 军事理论：战术雷达准星 + 暗橄榄盾
            ctx.fillStyle = '#1f2937';
            ctx.fillRect(x, y, size, size);
            const cx = x + size / 2;
            const cy = y + size / 2;
            ctx.strokeStyle = '#4ade80';
            ctx.lineWidth = 1.6;
            for (const rrR of [12, 24, 34]) {
                ctx.beginPath(); ctx.arc(cx, cy, rrR, 0, Math.PI * 2); ctx.stroke();
            }
            ctx.beginPath();
            ctx.moveTo(cx - 36, cy); ctx.lineTo(cx + 36, cy);
            ctx.moveTo(cx, cy - 36); ctx.lineTo(cx, cy + 36);
            ctx.stroke();
            ctx.fillStyle = 'rgba(74,222,128,0.28)';
            ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, 34, -Math.PI * 0.65, -Math.PI * 0.25); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath(); ctx.arc(cx + 14, cy - 16, 3.8, 0, Math.PI * 2); ctx.fill();
        } else if (isLaw) {
            // 思想道德与法治：藏青金天平
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#1e3a8a');
            bg.addColorStop(1, '#312e81');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const cx = x + size / 2;
            ctx.strokeStyle = '#fde047';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(cx, y + 18); ctx.lineTo(cx, y + size - 18);
            ctx.moveTo(cx - 24, y + 28); ctx.lineTo(cx + 24, y + 28);
            ctx.moveTo(cx - 16, y + size - 18); ctx.lineTo(cx + 16, y + size - 18);
            ctx.stroke();
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(cx - 24, y + 28); ctx.lineTo(cx - 31, y + 52); ctx.lineTo(cx - 17, y + 52); ctx.closePath();
            ctx.moveTo(cx + 24, y + 28); ctx.lineTo(cx + 17, y + 52); ctx.lineTo(cx + 31, y + 52); ctx.closePath();
            ctx.stroke();
        } else if (isHist) {
            // 近现代史 / 党史：暖棕金编年卷轴
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#78350f');
            bg.addColorStop(1, '#b45309');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            rr(ctx, x + 16, y + 16, size - 32, size - 32, 6);
            ctx.fillStyle = '#fef3c7';
            ctx.fill();
            ctx.fillStyle = '#92400e';
            ctx.fillRect(x + 12, y + 12, size - 24, 9);
            ctx.fillRect(x + 12, y + size - 21, size - 24, 9);
            ctx.fillStyle = '#b91c1c';
            ctx.fillRect(x + 26, y + 32, size - 52, 4);
            ctx.fillStyle = '#78350f';
            ctx.fillRect(x + 26, y + 43, size - 56, 3);
            ctx.fillRect(x + 26, y + 52, size - 62, 3);
            ctx.fillStyle = '#dc2626';
            ctx.beginPath(); ctx.arc(x + size - 26, y + 56, 6, 0, Math.PI * 2); ctx.fill();
        } else if (isPolicy) {
            // 形势与政策：紫蓝/绯红罗盘地球弧线
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, isP2 ? '#4c1d95' : '#991b1b');
            bg.addColorStop(1, isP2 ? '#2563eb' : '#ea580c');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const cx = x + size / 2;
            const cy = y + size / 2;
            ctx.strokeStyle = 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(cx, cy, size * 0.28, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.ellipse(cx, cy, size * 0.13, size * 0.28, 0, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(cx - size * 0.28, cy); ctx.lineTo(cx + size * 0.28, cy); ctx.stroke();
            ctx.fillStyle = '#fde047';
            ctx.font = '900 13px "Barlow",sans-serif';
            ctx.textAlign = 'right';
            ctx.fillText(isP2 ? 'II' : 'I', x + size - 10, y + 20);
        } else {
            const bg = ctx.createLinearGradient(x, y, x + size, y + size);
            bg.addColorStop(0, '#7f1d1d');
            bg.addColorStop(1, '#dc2626');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, size, size);
            const cx = x + size / 2;
            const cy = y + size * 0.44;
            ctx.strokeStyle = 'rgba(253,224,71,0.55)';
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.arc(cx, cy, size * 0.30, 0.25, Math.PI - 0.25); ctx.stroke();
            ctx.font = '900 32px "Segoe UI Symbol","Segoe UI",sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = '#fde047';
            ctx.fillText('★', cx, cy);
            ctx.fillStyle = 'rgba(255,255,255,0.28)';
            for (let i = 0; i < 4; i++) {
                ctx.fillRect(x + 18 + i * 16, y + size - 22, 9, 14);
            }
        }
    }
    // — 10) 导论/工程基础：等距立方体节点徽章 —
    else if (iconKey === 'intro') {
        const bg = ctx.createLinearGradient(x, y, x + size, y + size);
        bg.addColorStop(0, '#0f766e');
        bg.addColorStop(1, '#0284c7');
        ctx.fillStyle = bg;
        ctx.fillRect(x, y, size, size);
        const cx = x + size / 2;
        const cy = y + size / 2;
        const r = size * 0.28;
        const pts = [];
        for (let i = 0; i < 6; i++) {
            const a = -Math.PI / 2 + (i * Math.PI) / 3;
            pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        ctx.fillStyle = 'rgba(255,255,255,0.22)';
        ctx.beginPath(); pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy); ctx.lineTo(pts[0][0], pts[0][1]);
        ctx.moveTo(cx, cy); ctx.lineTo(pts[2][0], pts[2][1]);
        ctx.moveTo(cx, cy); ctx.lineTo(pts[4][0], pts[4][1]);
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2); ctx.fill();
    }
    // — 11) 其他/通识/未知学科：按课程名哈希轮换 6 套配色精装书本封面 —
    else {
        const hashPals = [
            { bg1: '#1e293b', bg2: '#6366f1', acc1: '#c4b5fd', acc2: '#fde047', sym: '◆' },
            { bg1: '#0f766e', bg2: '#06b6d4', acc1: '#a5f3fc', acc2: '#fef08a', sym: '◇' },
            { bg1: '#6d28d9', bg2: '#ec4899', acc1: '#fbcfe8', acc2: '#fde68a', sym: '✦' },
            { bg1: '#1d4ed8', bg2: '#38bdf8', acc1: '#bae6fd', acc2: '#fde047', sym: '◈' },
            { bg1: '#3f6212', bg2: '#16a34a', acc1: '#bbf7d0', acc2: '#fef08a', sym: '✿' },
            { bg1: '#9a3412', bg2: '#f59e0b', acc1: '#fde68a', acc2: '#ffffff', sym: '❖' },
        ];
        let h = 0;
        for (let i = 0; i < nameStr.length; i++) h = ((h * 31) + nameStr.charCodeAt(i)) >>> 0;
        const hp = iconKey === 'general' ? hashPals[h % hashPals.length] : { bg1: pal.bg1, bg2: pal.bg2, acc1: pal.acc1, acc2: pal.acc2, sym: pal.symbol };

        const bookX = x + 7;
        const bookY = y + 4;
        const bookW = size - 14;
        const bookH = size - 8;
        const spineW = 11;

        const shelfBg = ctx.createLinearGradient(x, y, x + size, y + size);
        shelfBg.addColorStop(0, 'rgba(255,255,255,0.22)');
        shelfBg.addColorStop(1, 'rgba(15,23,42,0.18)');
        ctx.fillStyle = shelfBg;
        ctx.fillRect(x, y, size, size);

        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.42)';
        ctx.shadowBlur = 7;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 3;
        rr(ctx, bookX, bookY, bookW, bookH, 4);
        ctx.fillStyle = hp.bg2;
        ctx.fill();
        ctx.restore();

        ctx.save();
        rr(ctx, bookX, bookY, bookW, bookH, 4);
        ctx.clip();

        const covG = ctx.createLinearGradient(bookX, bookY, bookX + bookW, bookY + bookH);
        covG.addColorStop(0, hp.bg1);
        covG.addColorStop(1, hp.bg2);
        ctx.fillStyle = covG;
        ctx.fillRect(bookX, bookY, bookW, bookH);

        ctx.fillStyle = '#f8f5ec';
        ctx.fillRect(bookX + bookW - 3.5, bookY + 2, 3.5, bookH - 4);
        ctx.fillStyle = 'rgba(0,0,0,0.28)';
        ctx.fillRect(bookX, bookY, spineW, bookH);
        ctx.fillStyle = 'rgba(255,255,255,0.26)';
        ctx.fillRect(bookX + spineW, bookY, 1.5, bookH);
        ctx.fillStyle = hp.acc2;
        ctx.fillRect(bookX + 1.5, bookY + 10, spineW - 3, 2.5);
        ctx.fillRect(bookX + 1.5, bookY + bookH - 12.5, spineW - 3, 2.5);

        const fx = bookX + spineW + 2;
        const fw = bookW - spineW - 5.5;
        ctx.fillStyle = hp.acc2;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(fx, bookY, fw, 3);
        ctx.globalAlpha = 1;
        ctx.strokeStyle = 'rgba(255,255,255,0.36)';
        ctx.lineWidth = 1;
        ctx.strokeRect(fx + 3, bookY + 7, fw - 6, bookH - 14);

        const cleanName = nameStr.replace(/（.*?）|\(.*?\)/g, '').trim();
        const shortTitle = cleanName.length <= 4
            ? [cleanName]
            : [cleanName.slice(0, Math.min(3, cleanName.length)), cleanName.slice(Math.min(3, cleanName.length), 6)];

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(size * 0.16)}px "Segoe UI Symbol","Segoe UI","Microsoft YaHei",sans-serif`;
        ctx.fillStyle = hp.acc2;
        ctx.fillText(hp.sym, fx + fw / 2, bookY + 22);
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.fillRect(fx + fw * 0.26, bookY + 31, fw * 0.48, 1);

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(10, Math.round(fw * 0.23))}px "STKaiti","KaiTi","Microsoft YaHei",serif`;
        if (shortTitle.length === 1) {
            ctx.fillText(fitText(ctx, shortTitle[0], fw - 6), fx + fw / 2, bookY + bookH * 0.54);
        } else {
            ctx.fillText(fitText(ctx, shortTitle[0], fw - 6), fx + fw / 2, bookY + bookH * 0.48);
            ctx.fillText(fitText(ctx, shortTitle[1], fw - 6), fx + fw / 2, bookY + bookH * 0.65);
        }

        ctx.font = '800 8.5px "Segoe UI",sans-serif';
        ctx.fillStyle = hp.acc1;
        ctx.fillText(pal.sub, fx + fw / 2, bookY + bookH - 13);
        ctx.restore();
    }

    // 统一「街机封面」包装：斜向光带 + 右上点阵 + 左下学科标签（与英语系列同款；英语/体育自带标签）
    if (iconKey !== 'eng' && iconKey !== 'pe' && iconKey !== 'general') {
        const showTag = iconKey !== 'optic';
        ctx.save();
        ctx.fillStyle = 'rgba(255,255,255,0.07)';
        ctx.beginPath();
        ctx.moveTo(x + size * 0.45, y); ctx.lineTo(x + size * 0.8, y);
        ctx.lineTo(x + size * 0.35, y + size); ctx.lineTo(x, y + size);
        ctx.lineTo(x, y + size * 0.7); ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
            ctx.beginPath(); ctx.arc(x + size * 0.62 + i * 7, y + 9 + j * 7, 1.2, 0, Math.PI * 2); ctx.fill();
        }
        const tag = showTag ? pal.sub : '';
        ctx.font = '900 9.5px "Barlow","Segoe UI",sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const tagW = ctx.measureText(tag).width + 12;
        if (tag) {
            rr(ctx, x + 5, y + 5, tagW - 2, 13, 6.5);
            ctx.fillStyle = 'rgba(0,0,0,0.5)';
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(tag, x + 10, y + 11.5);
        }
        ctx.restore();
    }

    ctx.restore();

    // 实验/实习/实训课程：在右上角叠加统一小巧 LAB 角标（保留各学科专属封面图，不再全是烧瓶）
    if (course.meta?.isLab || course.meta?.key === 'lab') {
        const bw = 34;
        const bh = 15;
        const bx = x + size - bw - 4;
        const by = y + 4;
        ctx.save();
        rr(ctx, bx, by, bw, bh, 4);
        ctx.fillStyle = 'rgba(15,23,42,0.82)';
        ctx.fill();
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#5eead4';
        ctx.stroke();
        ctx.font = '900 9px "Barlow","Segoe UI",sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#5eead4';
        ctx.fillText('LAB', bx + bw / 2, by + bh / 2 + 0.5);
        ctx.restore();
    }

    rr(ctx, x, y, size, size, 9);
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.stroke();
}

function drawRankIcon(ctx, x, y, w, h, rank) {
    // 仿参考图白色托盘上的立体炫彩评级文字徽标（精简细描边，通透高级）
    ctx.save();
    ctx.font = 'italic 900 25px "Segoe UI Black","Arial Black","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const cx = x + w / 2;
    const cy = y + h / 2 + 1;

    ctx.lineWidth = rank.startsWith('SSS') ? 3.0 : 2.6;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = rank.startsWith('SSS')
        ? '#6b21a8'
        : rank.startsWith('SS')
            ? '#9a3412'
            : rank.startsWith('S')
                ? '#78350f'
                : rank.startsWith('A')
                    ? '#881337'
                    : '#334155';
    ctx.strokeText(rank, cx, cy);

    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    if (rank === 'SSS+' || rank === 'SSS') {
        // 柔和通透糖果虹彩（对齐樱粉主题与舞萌原版质感）
        g.addColorStop(0.00, '#ff6ba8');
        g.addColorStop(0.28, '#ffd166');
        g.addColorStop(0.54, '#7ae582');
        g.addColorStop(0.78, '#56ccf2');
        g.addColorStop(1.00, '#b388ff');
    } else if (rank.startsWith('SS')) {
        g.addColorStop(0, '#fef08a');
        g.addColorStop(0.55, '#fb923c');
        g.addColorStop(1, '#ea580c');
    } else if (rank.startsWith('S')) {
        // S / S+ 金色
        g.addColorStop(0, '#fef9c3');
        g.addColorStop(0.5, '#facc15');
        g.addColorStop(1, '#d97706');
    } else if (rank.startsWith('A')) {
        // AAA / AA / A 红色
        g.addColorStop(0, '#fda4af');
        g.addColorStop(0.5, '#fb7185');
        g.addColorStop(1, '#e11d48');
    } else {
        g.addColorStop(0, '#cbd5e1');
        g.addColorStop(1, '#64748b');
    }
    ctx.fillStyle = g;
    ctx.fillText(rank, cx, cy);
    ctx.restore();
}

function drawTrayMedal(ctx, x, y, w, h, label, kind) {
    ctx.save();
    rr(ctx, x, y, w, h, h / 2);
    if (kind === 'AP') {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#fde047');
        g.addColorStop(0.5, '#f97316');
        g.addColorStop(1, '#ec4899');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#fb923c';
    } else if (kind === 'FC') {
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#4ade80');
        g.addColorStop(1, '#16a34a');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#15803d';
    } else if (kind === 'FCP') {
        // FC+（全勤 + 作业全交）：同系升级亮绿 + 金色细边框（无 FC 必无 FC+）
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#86efac');
        g.addColorStop(0.55, '#22c55e');
        g.addColorStop(1, '#15803d');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#fde047';
    } else if (kind === 'FDXP') {
        // FDX+（全部提前 >2 天提交）：橙红色渐变
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#fb923c');
        g.addColorStop(0.5, '#ea580c');
        g.addColorStop(1, '#e11d48');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#fde047';
    } else if (kind === 'FS') {
        // FS（全部提前 ≥1 天提交）：翠绿渐变
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#4ade80');
        g.addColorStop(1, '#16a34a');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#15803d';
    } else if (kind === 'SYNC') {
        // SYNC（作业全交）：清透青蓝渐变
        const g = ctx.createLinearGradient(x, y, x + w, y + h);
        g.addColorStop(0, '#2dd4bf');
        g.addColorStop(1, '#0284c7');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#0ea5e9';
    } else {
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#cbd5e1';
    }
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.font = w <= 38 ? '900 11.5px "Barlow","Segoe UI",sans-serif' : '900 12px "Barlow","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = (kind === 'AP' || kind === 'FC' || kind === 'FCP' || kind === 'FS' || kind === 'FDXP' || kind === 'SYNC')
        ? '#ffffff'
        : '#94a3b8';
    ctx.fillText(label, x + w / 2, y + h / 2 + 0.5);
    ctx.restore();
}

function drawCourseCard(ctx, x, y, w, h, course, rankIndex) {
    const st = TIER_STYLES[course.tier] || TIER_STYLES.BASIC;

    // 外投影隔离（干净轻微阴影）
    ctx.save();
    ctx.shadowColor = 'rgba(30,27,75,0.22)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 3;
    rr(ctx, x, y, w, h, 10);
    ctx.fillStyle = st.top1;
    ctx.fill();
    ctx.restore();

    // 卡片裁剪主体：纯色分框（无杂乱斜纹/强渐变）
    ctx.save();
    resetShadow(ctx);
    rr(ctx, x, y, w, h, 10);
    ctx.clip();

    ctx.fillStyle = st.isLight ? '#f5f3ff' : st.top1;
    ctx.fillRect(x, y, w, h);
    ctx.restore();

    // 纯色外边框
    rr(ctx, x, y, w, h, 10);
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = st.isLight ? '#a855f7' : st.border;
    ctx.stroke();

    // 左侧封面：直接占满整格高度（正方形）
    const jPad = 6;
    const jSize = h - jPad * 2;
    drawJacket(ctx, x + jPad, y + jPad, jSize, course);

    // 右侧信息区
    const rx = x + jPad + jSize + 10;
    const rw = w - jPad - jSize - 18;

    // 1) 课程名 + 右上角纯色学期/排名小签（原封面下方信息移至此处）
    const termTag = `${course.termShort}`;
    const rankTag = `#${rankIndex}`;
    const tagBlockW = 74;

    ctx.font = '800 16.5px "Segoe UI","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.text;
    ctx.fillText(fitText(ctx, course.courseName, rw - tagBlockW - 6), rx, y + 20);

    // 右上角学期 + 排名纯色标签
    const tagY = y + 11;
    rr(ctx, x + w - 8 - 34, tagY, 34, 18, 4);
    ctx.fillStyle = st.isLight ? '#ede9fe' : 'rgba(255,255,255,0.92)';
    ctx.fill();
    ctx.font = `800 10px ${NUM_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.isLight ? '#6d28d9' : st.tagBg;
    ctx.fillText(rankTag, x + w - 8 - 17, tagY + 9.5);

    rr(ctx, x + w - 8 - 34 - 40, tagY, 37, 18, 4);
    ctx.fillStyle = st.tagBg;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(termTag, x + w - 8 - 34 - 21.5, tagY + 9.5);

    // 纯色细分割线
    ctx.fillStyle = st.isLight ? '#a855f7' : 'rgba(255,255,255,0.88)';
    ctx.fillRect(rx, y + 34, rw, 2);

    // 2) 大号略微倾斜 Barlow 达成率
    ctx.save();
    ctx.translate(rx, y + 60);
    ctx.transform(1, 0, -0.09, 1, 0, 0);
    ctx.font = `800 34px ${NUM_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.text;
    if (!st.isLight) {
        ctx.shadowColor = st.textShadow || 'rgba(0,0,0,0.36)';
        ctx.shadowBlur = 3;
        ctx.shadowOffsetY = 1;
    }
    ctx.fillText(course.scoreFormatted, 0, 0);
    ctx.restore();

    // 右侧卷面星级（1~5✦）
    const dxStars = Number.isFinite(course.dxStars) ? course.dxStars : 0;
    const starColor = dxStars >= 5
        ? '#fef08a'
        : dxStars >= 3
            ? '#fbbf24'
            : dxStars >= 1
                ? '#6ee7b7'
                : 'rgba(255,255,255,0.28)';
    for (let i = 0; i < Math.min(5, dxStars); i++) {
        const sx = x + w - 13 - i * 10;
        const sy = y + 60;
        drawSparkle(ctx, sx, sy, dxStars >= 5 ? 5.2 : 4.5, starColor);
    }

    // 3) Sub-row：左 `15.3 ▸ 405`（矢量圆润箭头替代粗糙 ASCII `=>`），右 `6.0cr/G4.0`
    ctx.font = `800 14.5px ${NUM_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = st.subText;
    const constStr = course.constant.toFixed(1);
    const constW = ctx.measureText(constStr).width;
    const subY = y + 86;
    ctx.fillText(constStr, rx, subY);

    // 居中对齐矢量箭头（细圆头横杆 + 利落双斜翼箭头）
    const ax = rx + constW + 7;
    const ay = subY - 0.5;
    ctx.save();
    ctx.strokeStyle = st.subText;
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax + 12, ay);
    ctx.stroke();
    ctx.fillStyle = st.subText;
    ctx.beginPath();
    ctx.moveTo(ax + 14, ay);
    ctx.lineTo(ax + 8.5, ay - 3.6);
    ctx.lineTo(ax + 9.8, ay);
    ctx.lineTo(ax + 8.5, ay + 3.6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillText(String(course.rating), ax + 21, subY);

    ctx.font = `700 12.5px ${NUM_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${Number(course.credit).toFixed(1)} 学分`, x + w - 10, y + 86);

    // 4) 右侧内嵌纯白圆角徽章胶囊（纯色）
    const pillX = rx;
    const pillY = y + h - 38;
    const pillW = rw;
    const pillH = 30;
    rr(ctx, pillX, pillY, pillW, pillH, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    if (st.isLight) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = '#c4b5fd';
        ctx.stroke();
    }

    const by = pillY + 4;
    // 纯舞萌 3 槽徽章胶囊：评级 + FC/FC+/AP（共用绿色/金橙槽位） + SYNC（作业全部及时交）
    drawRankIcon(ctx, pillX + 8, by - 1, 74, 24, course.rank);

    if (course.badge === 'AP') {
        drawTrayMedal(ctx, pillX + 90, by + 0.5, 44, 21, 'AP', 'AP');
    } else if (course.badge === 'FC+') {
        drawTrayMedal(ctx, pillX + 90, by + 0.5, 44, 21, 'FC+', 'FCP');
    } else if (course.badge === 'FC') {
        drawTrayMedal(ctx, pillX + 90, by + 0.5, 44, 21, 'FC', 'FC');
    } else {
        drawTrayMedal(ctx, pillX + 90, by + 0.5, 44, 21, 'FC', 'OFF');
    }

    // 作业同步要求块（共用一格）：FDX+（提前>2天，橙红） > FS（提前≥1天，翠绿） > SYNC（全交，青蓝）
    const hasHw = Boolean(course.tronDetail?.homework?.total > 0);
    if (course.hwSyncBadge === 'FDX+') {
        drawTrayMedal(ctx, pillX + 142, by + 0.5, 56, 21, 'FDX+', 'FDXP');
    } else if (course.hwSyncBadge === 'FS') {
        drawTrayMedal(ctx, pillX + 142, by + 0.5, 56, 21, 'FS', 'FS');
    } else if (course.hwSyncBadge === 'SYNC') {
        drawTrayMedal(ctx, pillX + 142, by + 0.5, 56, 21, 'SYNC', 'SYNC');
    } else if (hasHw) {
        drawTrayMedal(ctx, pillX + 142, by + 0.5, 56, 21, 'SYNC', 'OFF');
    }
}

function drawEmptyCard(ctx, x, y, w, h) {
    ctx.save();
    rr(ctx, x, y, w, h, 11);
    ctx.fillStyle = 'rgba(255,255,255,0.44)';
    ctx.fill();
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = 'rgba(255,255,255,0.88)';
    ctx.stroke();
    ctx.setLineDash([]);

    // 柔和的中心占位圆环（比生硬大字 EMPTY 更耐看）
    ctx.strokeStyle = 'rgba(71,85,105,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2 - 8, 16, 0, Math.PI * 2);
    ctx.stroke();

    ctx.font = '700 11px "Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(71,85,105,0.52)';
    ctx.fillText('— EMPTY —', x + w / 2, y + h / 2 + 22);
    ctx.restore();
}

function drawDividerBand(ctx, y, h, activeTerm, dividerImage, theme, dividerChara) {
    ctx.save();
    if (dividerImage) {
        ctx.save();
        rr(ctx, 48, y + 6, CANVAS_W - 96, h - 12, 14);
        ctx.clip();
        const scale = Math.max((CANVAS_W - 96) / dividerImage.width, (h - 12) / dividerImage.height);
        const dw = dividerImage.width * scale;
        const dh = dividerImage.height * scale;
        ctx.drawImage(dividerImage, (CANVAS_W - dw) / 2, y + (h - dh) / 2, dw, dh);
        ctx.restore();
        rr(ctx, 48, y + 6, CANVAS_W - 96, h - 12, 14);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(255,255,255,0.92)';
        ctx.stroke();
        ctx.restore();
        return;
    }

    // 街机海报风平面设计分割条（斜切动感色带 + 印刷波点 + 贴纸风 BEST 10 徽章 + 八键同心微型图腾）
    const padX = 48;
    const midY = y + h / 2;
    const bandW = CANVAS_W - padX * 2;
    const bandH = 58;
    const bandY = midY - bandH / 2;

    // 外投影
    ctx.save();
    ctx.shadowColor = 'rgba(88,28,135,0.16)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 4;
    rr(ctx, padX, bandY, bandW, bandH, 18);
    ctx.fillStyle = theme.isDark ? '#1e1b4b' : '#ffffff';
    ctx.fill();
    ctx.restore();

    // 裁剪内部海报底纹
    ctx.save();
    rr(ctx, padX, bandY, bandW, bandH, 18);
    ctx.clip();

    const washG = ctx.createLinearGradient(padX, bandY, padX + bandW, bandY);
    if (theme.isDark) {
        washG.addColorStop(0.0, 'rgba(236,72,153,0.28)');
        washG.addColorStop(0.5, 'rgba(30,27,75,0.88)');
        washG.addColorStop(1.0, 'rgba(56,189,248,0.28)');
    } else {
        washG.addColorStop(0.0, '#ffe4f0');
        washG.addColorStop(0.32, '#ffffff');
        washG.addColorStop(0.68, '#ffffff');
        washG.addColorStop(1.0, '#e0f2fe');
    }
    ctx.fillStyle = washG;
    ctx.fillRect(padX, bandY, bandW, bandH);

    // 左侧斜切撞色速度条（纯平面张力）
    ctx.save();
    ctx.globalAlpha = theme.isDark ? 0.42 : 0.72;
    for (const [ox, sw, col] of [
        [-18, 42, theme.divGrad[0]],
        [34, 16, '#fde047'],
        [58, 8, theme.divGrad[1]],
        [242, 10, '#f9a8d4'],
    ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(padX + ox + 16, bandY);
        ctx.lineTo(padX + ox + sw + 16, bandY);
        ctx.lineTo(padX + ox + sw, bandY + bandH);
        ctx.lineTo(padX + ox, bandY + bandH);
        ctx.closePath();
        ctx.fill();
    }
    // 右侧反向斜切色带
    for (const [ox, sw, col] of [
        [bandW - 26, 44, theme.divGrad[2]],
        [bandW - 52, 14, '#7dd3fc'],
        [bandW - 72, 7, '#f472b6'],
    ]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(padX + ox, bandY);
        ctx.lineTo(padX + ox + sw, bandY);
        ctx.lineTo(padX + ox + sw - 16, bandY + bandH);
        ctx.lineTo(padX + ox - 16, bandY + bandH);
        ctx.closePath();
        ctx.fill();
    }
    ctx.restore();

    // 左右渐变衰减印刷波点纹理
    ctx.save();
    for (let dx = 110; dx < bandW - 110; dx += 20) {
        const dist = Math.abs(dx - bandW / 2) / (bandW / 2);
        if (dist < 0.36) continue;
        const r = 1.4 + (dist - 0.36) * 3.6;
        ctx.fillStyle = theme.isDark
            ? 'rgba(255,255,255,0.14)'
            : (dx < bandW / 2 ? 'rgba(244,114,182,0.22)' : 'rgba(56,189,248,0.24)');
        for (const dy of [14, 29, 44]) {
            ctx.beginPath();
            ctx.arc(padX + dx + (dy === 29 ? 10 : 0), bandY + dy, r, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();

    // 底部极细全宽彩虹压边条
    const edgeG = ctx.createLinearGradient(padX, 0, padX + bandW, 0);
    edgeG.addColorStop(0.0, '#fb7185');
    edgeG.addColorStop(0.25, '#fde047');
    edgeG.addColorStop(0.5, '#4ade80');
    edgeG.addColorStop(0.75, '#38bdf8');
    edgeG.addColorStop(1.0, '#c084fc');
    ctx.fillStyle = edgeG;
    ctx.fillRect(padX, bandY + bandH - 4, bandW, 4);

    ctx.restore();

    // 外描边（白+淡紫双线海报框）
    rr(ctx, padX, bandY, bandW, bandH, 18);
    ctx.lineWidth = 3;
    ctx.strokeStyle = theme.isDark ? 'rgba(196,181,253,0.45)' : '#ffffff';
    ctx.stroke();

    // 左侧：贴纸风倾斜 BEST 10 徽章胶囊
    const badgeX = padX + 54;
    const badgeY = midY - 19;
    const badgeW = 132;
    const badgeH = 38;
    ctx.save();
    rr(ctx, badgeX, badgeY, badgeW, badgeH, 11);
    const bGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + badgeH);
    bGrad.addColorStop(0, theme.divGrad[0]);
    bGrad.addColorStop(0.55, theme.divGrad[1]);
    bGrad.addColorStop(1, theme.divGrad[2]);
    ctx.fillStyle = bGrad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.font = 'italic 900 22px "Barlow","Segoe UI",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('BEST 10', badgeX + badgeW / 2, midY + 1);
    ctx.restore();

    ctx.font = '800 17px "Segoe UI","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.isDark ? '#e2e8f0' : '#334155';
    ctx.fillText('当期精选', badgeX + badgeW + 18, midY + 1);

    // 右侧：高对比学期胶囊
    const termText = activeTerm || '当期学期';
    ctx.font = '800 16px "Segoe UI","Microsoft YaHei",sans-serif';
    const pillW = Math.max(216, ctx.measureText(termText).width + 48);
    const pillH = 36;
    const pillX = CANVAS_W - padX - pillW - 44;
    const pillY = midY - pillH / 2;

    rr(ctx, pillX, pillY, pillW, pillH, 18);
    ctx.fillStyle = theme.isDark ? 'rgba(15,23,42,0.72)' : '#ffffff';
    ctx.fill();
    const borderG = ctx.createLinearGradient(pillX, pillY, pillX + pillW, pillY);
    borderG.addColorStop(0, theme.divGrad[0]);
    borderG.addColorStop(1, theme.divGrad[2]);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = borderG;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = theme.isDark ? '#e0e7ff' : '#312e81';
    ctx.fillText(termText, pillX + pillW / 2, midY + 1);
    drawDiamond(ctx, pillX + 16, midY, 3.6, theme.divGrad[0]);
    drawDiamond(ctx, pillX + pillW - 16, midY, 3.6, theme.divGrad[2]);

    // 居中平面视觉：双层微型街机圆环 + 渐变尖锥速度线 + 闪星
    const leftEdge = badgeX + badgeW + 104;
    const rightEdge = pillX - 24;
    if (rightEdge > leftEdge + 120) {
        const cx = (leftEdge + rightEdge) / 2;
        const lineG = ctx.createLinearGradient(leftEdge, 0, rightEdge, 0);
        lineG.addColorStop(0.0, 'rgba(225,29,72,0.0)');
        lineG.addColorStop(0.25, theme.divGrad[0]);
        lineG.addColorStop(0.5, theme.divGrad[1]);
        lineG.addColorStop(0.75, theme.divGrad[2]);
        lineG.addColorStop(1.0, 'rgba(37,99,235,0.0)');

        ctx.save();
        ctx.globalAlpha = 0.72;
        ctx.fillStyle = lineG;
        ctx.fillRect(leftEdge, midY - 1.5, rightEdge - leftEdge, 3);
        ctx.restore();

        // 中心角色徽章（「10」吉祥物立绘）或默认双环菱形图腾
        if (dividerChara) {
            ctx.save();
            const ratio = dividerChara.width / Math.max(1, dividerChara.height);
            const ch = 196;
            const cw = ch * ratio;
            ctx.shadowColor = 'rgba(88,28,135,0.22)';
            ctx.shadowBlur = 14;
            ctx.shadowOffsetY = 5;
            ctx.drawImage(dividerChara, cx - cw / 2, midY - ch / 2 + 12, cw, ch);
            ctx.restore();
            drawSparkle(ctx, cx - cw / 2 - 10, midY - 1, 10, '#f472b6', 0.92);
            drawSparkle(ctx, cx + cw / 2 + 10, midY - 1, 10, '#38bdf8', 0.92);
            drawDiamond(ctx, cx - cw / 2 - 42, midY, 4.5, '#fde047');
            drawDiamond(ctx, cx + cw / 2 + 42, midY, 4.5, '#fde047');
        } else {
            ctx.save();
            ctx.fillStyle = theme.isDark ? '#1e1b4b' : '#ffffff';
            ctx.beginPath(); ctx.arc(cx, midY, 17, 0, Math.PI * 2); ctx.fill();
            ctx.lineWidth = 2.6;
            ctx.strokeStyle = theme.divGrad[1];
            ctx.stroke();
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = '#fde047';
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.arc(cx, midY, 11.5, 0, Math.PI * 2); ctx.stroke();
            ctx.setLineDash([]);
            drawDiamond(ctx, cx, midY, 6, theme.divGrad[0]);
            drawSparkle(ctx, cx - 44, midY - 1, 8, '#f472b6', 0.9);
            drawSparkle(ctx, cx + 44, midY - 1, 8, '#38bdf8', 0.9);
            drawDiamond(ctx, cx - 76, midY, 3.6, '#fde047');
            drawDiamond(ctx, cx + 76, midY, 3.6, '#fde047');
            ctx.restore();
        }
    }

    ctx.restore();
}

export function renderB50Canvas(canvas, data, options = {}, images = {}) {
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    resetShadow(ctx);

    const theme = getThemeById(options.themeId);
    const seed = options.styleSeed || 20270808;

    drawBackground(ctx, images.bg, theme, seed);
    const afterHeader = drawHeader(ctx, data, options, images, theme, seed);

    // 紧凑 5 列排版（仿参考图高密度信息感）
    const padX = 48;
    const gapX = 12;
    const gapY = 12;
    const cols = 5;
    const cardW = (CANVAS_W - padX * 2 - gapX * (cols - 1)) / cols;
    const cardH = 148;

    // B35 细精致分区角标（仿 EasyMai section-title 渐变竖条风格）
    const b35Top = afterHeader + 38;
    ctx.save();
    const barG = ctx.createLinearGradient(padX, afterHeader + 10, padX, afterHeader + 28);
    barG.addColorStop(0, '#ec4899');
    barG.addColorStop(1, '#6366f1');
    rr(ctx, padX, afterHeader + 9, 6, 20, 3);
    ctx.fillStyle = barG;
    ctx.fill();
    ctx.font = '900 16px "Segoe UI","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.isDark ? '#e0e7ff' : '#312e81';
    ctx.fillText(`BEST 30  ·  往期精选`, padX + 16, afterHeader + 19);
    const lineG = ctx.createLinearGradient(padX + 200, 0, CANVAS_W - padX, 0);
    lineG.addColorStop(0, 'rgba(99,102,241,0.45)');
    lineG.addColorStop(1, 'rgba(255,255,255,0.0)');
    ctx.fillStyle = lineG;
    ctx.fillRect(padX + 200, afterHeader + 18, CANVAS_W - padX * 2 - 200, 2);
    ctx.restore();

    for (let i = 0; i < 30; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = padX + col * (cardW + gapX);
        const cy = b35Top + row * (cardH + gapY);
        if (data.b35[i]) drawCourseCard(ctx, cx, cy, cardW, cardH, data.b35[i], i + 1);
        else drawEmptyCard(ctx, cx, cy, cardW, cardH);
    }

    const divY = b35Top + 6 * (cardH + gapY) + 18;
    const divH = 74;
    drawDividerBand(ctx, divY, divH, data.activeTerm, images.divider, theme, images.dividerChara);

    const b15Top = divY + divH + 18;
    for (let i = 0; i < 10; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const cx = padX + col * (cardW + gapX);
        const cy = b15Top + row * (cardH + gapY);
        if (data.b15[i]) drawCourseCard(ctx, cx, cy, cardW, cardH, data.b15[i], i + 1);
        else drawEmptyCard(ctx, cx, cy, cardW, cardH);
    }

    const footH = 66;
    const footY = CANVAS_H - footH;
    ctx.save();
    ctx.fillStyle = 'rgba(24,24,34,0.92)';
    ctx.fillRect(0, footY, CANVAS_W, footH);
    const footLine = ctx.createLinearGradient(0, footY, CANVAS_W, footY);
    footLine.addColorStop(0, '#ec4899');
    footLine.addColorStop(0.5, '#a855f7');
    footLine.addColorStop(1, '#38bdf8');
    ctx.fillStyle = footLine;
    ctx.fillRect(0, footY, CANVAS_W, 4);
    ctx.font = '900 24px "Segoe UI","Microsoft YaHei",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(
        options.footerText || 'USST · ACADEMIC B40',
        CANVAS_W / 2, footY + footH / 2 + 2
    );
    ctx.restore();
}

const _jacketUrlCache = new Map();

/**
 * 复用 B40 主画布同款 drawJacket 渲染单门课程曲绘为 PNG dataURL（供课表跑图 /timetable 直接使用）
 */
export function renderCourseJacketDataUrl(course, size = 140) {
    if (typeof document === 'undefined' || !course) return '';
    const iconKey = course.meta?.icon || 'general';
    const key = `${iconKey}|${course.courseName || ''}|${size}`;
    if (_jacketUrlCache.has(key)) return _jacketUrlCache.get(key);
    try {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return '';
        drawJacket(ctx, 0, 0, size, course);
        const url = canvas.toDataURL('image/png');
        _jacketUrlCache.set(key, url);
        return url;
    } catch {
        return '';
    }
}
