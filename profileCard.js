/**
 * Module vẽ Profile Card ("DANH THIẾP NGƯỜI NGHẸO" / "THẺ NGƯỜI NGHẸO")
 * Sử dụng @napi-rs/canvas (tự fallback về Embed nếu chưa cài @napi-rs/canvas).
 */

const fs = require('fs');
const path = require('path');

let canvasLib = null;
try {
    canvasLib = require('@napi-rs/canvas');
} catch {
    canvasLib = null;
}

const TS_STONE_ICON_PATH = path.join(__dirname, 'assets', 'da_thien_thuong.png');

function formatNum(n) {
    return Number(n || 0).toLocaleString('vi-VN');
}

function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function isCanvasAvailable() {
    return !!canvasLib;
}

async function generateProfileCardBuffer(params) {
    if (!canvasLib) return null;

    const { createCanvas, loadImage } = canvasLib;
    const {
        displayName,
        avatarUrl,
        level,
        xp,
        nextXp,
        totalXp,
        fame,
        vanNgoc,
        nganPhieu,
        tsStones,
        totalJadeUsed,
        giftableStones,
        totalPulls,
        topAffection, // Array<{ name, score }>
        ownedMounts   // Array<{ code, tier, name, count, tsValue }>
    } = params;

    const shownMounts = ownedMounts.slice(0, 12);
    const listHeight = Math.max(1, shownMounts.length) * 46 + 24;
    const W = 1040;
    const H = 435 + listHeight;

    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');

    // Outer ambient gradient border (Royal Sapphire → Emerald Jade → Gold)
    const outerGrad = ctx.createLinearGradient(0, 0, W, H);
    outerGrad.addColorStop(0, '#3b5bdb');
    outerGrad.addColorStop(0.5, '#20c997');
    outerGrad.addColorStop(1, '#f4c95d');
    ctx.fillStyle = outerGrad;
    drawRoundedRect(ctx, 0, 0, W, H, 26);
    ctx.fill();

    // Inner dark obsidian card background
    ctx.fillStyle = '#12151f';
    drawRoundedRect(ctx, 4, 4, W - 8, H - 8, 22);
    ctx.fill();

    // Subtle top ambient jade-gold glow
    const glow = ctx.createRadialGradient(200, 60, 20, 200, 60, 420);
    glow.addColorStop(0, 'rgba(56, 217, 169, 0.14)');
    glow.addColorStop(1, 'rgba(18, 21, 31, 0)');
    ctx.fillStyle = glow;
    drawRoundedRect(ctx, 4, 4, W - 8, 260, 22);
    ctx.fill();

    // Header Banner Container
    ctx.fillStyle = 'rgba(30, 35, 50, 0.85)';
    ctx.strokeStyle = 'rgba(244, 201, 93, 0.22)';
    ctx.lineWidth = 1.5;
    drawRoundedRect(ctx, 20, 20, W - 40, 140, 18);
    ctx.fill();
    ctx.stroke();

    // Circular Avatar
    const avX = 42;
    const avY = 38;
    const avSize = 104;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    try {
        if (avatarUrl) {
            const avatar = await loadImage(avatarUrl);
            ctx.drawImage(avatar, avX, avY, avSize, avSize);
        } else {
            ctx.fillStyle = '#2d3748';
            ctx.fillRect(avX, avY, avSize, avSize);
        }
    } catch {
        ctx.fillStyle = '#2d3748';
        ctx.fillRect(avX, avY, avSize, avSize);
    }
    ctx.restore();

    // Avatar ring
    ctx.strokeStyle = '#38d9a9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2 + 1, 0, Math.PI * 2);
    ctx.stroke();

    // Title: THẺ NGƯỜI NGHẸO
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillText('THẺ NGƯỜI NGHẸO', 168, 76);

    // Điểm Nổi Tiếng (Top Right)
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4c95d';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(`ĐIỂM NỔI TIẾNG  ${formatNum(fame)}`, W - 44, 68);
    ctx.textAlign = 'left';

    // Username
    const safeName = (displayName || 'Giang Hồ').slice(0, 22);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(safeName, 168, 122);
    const nameWidth = ctx.measureText(safeName).width;

    // LV. Badge
    const badgeX = 182 + nameWidth;
    const badgeY = 98;
    const badgeText = `LV. ${level}`;
    ctx.font = 'bold 17px sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 26;
    const badgeGrad = ctx.createLinearGradient(badgeX, badgeY, badgeX + badgeW, badgeY + 30);
    badgeGrad.addColorStop(0, '#4c6ef5');
    badgeGrad.addColorStop(1, '#7048e8');
    ctx.fillStyle = badgeGrad;
    drawRoundedRect(ctx, badgeX, badgeY, badgeW, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(badgeText, badgeX + 13, badgeY + 21);

    // XP Progress Bar
    const barX = badgeX + badgeW + 18;
    const barY = 104;
    const barW = Math.max(160, Math.min(300, W - 48 - barX));
    const barH = 14;
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, barX, barY, barW, barH, 7);
    ctx.fill();
    const pct = Math.max(0.03, Math.min(1, xp / Math.max(1, nextXp)));
    const xpGrad = ctx.createLinearGradient(barX, barY, barX + barW * pct, barY);
    xpGrad.addColorStop(0, '#20c997');
    xpGrad.addColorStop(1, '#69db7c');
    ctx.fillStyle = xpGrad;
    drawRoundedRect(ctx, barX, barY, barW * pct, barH, 7);
    ctx.fill();

    // XP Text below bar
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 13px sans-serif';
    ctx.fillText(`${formatNum(xp)} / ${formatNum(nextXp)} XP • Tổng XP: ${formatNum(totalXp)}`, barX, barY + 33);

    // 6 Stat Boxes Row
    const stats = [
        { label: 'NGỌC HIỆN CÓ', value: formatNum(vanNgoc), color: '#4dabf7' },
        { label: 'NGÂN PHIẾU', value: formatNum(nganPhieu), color: '#51cf66' },
        { label: 'ĐÁ THIÊN THƯỞNG', value: formatNum(tsStones), color: '#f4c95d', icon: true },
        { label: 'TỔNG NGỌC ĐÃ DÙNG', value: formatNum(totalJadeUsed), color: '#f8fafc' },
        { label: 'ĐÁ CÓ THỂ TẶNG', value: formatNum(giftableStones), color: '#38d9a9' },
        { label: 'TỔNG GACHA ĐÃ PULL', value: formatNum(totalPulls), color: '#f8fafc' },
    ];

    let tsIconImg = null;
    if (fs.existsSync(TS_STONE_ICON_PATH)) {
        try {
            tsIconImg = await loadImage(TS_STONE_ICON_PATH);
        } catch {
            tsIconImg = null;
        }
    }

    const boxGap = 14;
    const boxW = (W - 48 - boxGap * 5) / 6;
    const boxY = 180;
    const boxH = 104;

    stats.forEach((st, i) => {
        const bx = 24 + i * (boxW + boxGap);
        ctx.fillStyle = 'rgba(28, 33, 47, 0.92)';
        ctx.strokeStyle = st.icon ? 'rgba(244, 201, 93, 0.45)' : 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = st.icon ? 1.8 : 1;
        drawRoundedRect(ctx, bx, boxY, boxW, boxH, 14);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText(st.label, bx + 14, boxY + 28, boxW - 28);

        ctx.fillStyle = st.color;
        ctx.font = 'bold 24px sans-serif';
        if (st.icon && tsIconImg) {
            ctx.drawImage(tsIconImg, bx + 14, boxY + 46, 36, 36);
            ctx.fillText(st.value, bx + 58, boxY + 73, boxW - 68);
        } else {
            ctx.fillText(st.value, bx + 14, boxY + 73, boxW - 28);
        }
    });

    // Top Hảo Cảm Box
    const affY = 300;
    ctx.fillStyle = 'rgba(28, 33, 47, 0.85)';
    ctx.strokeStyle = 'rgba(240, 101, 149, 0.25)';
    ctx.lineWidth = 1;
    drawRoundedRect(ctx, 24, affY, W - 48, 76, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#f783ac';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(`TOP HẢO CẢM VỚI @${safeName}`, 42, affY + 28);

    if (topAffection && topAffection.length > 0) {
        const line = topAffection
            .slice(0, 3)
            .map(a => `${formatNum(a.score)}  ${a.name}`)
            .join('    •    ');
        ctx.fillStyle = '#f8fafc';
        ctx.font = '600 18px sans-serif';
        ctx.fillText(line, 42, affY + 56, W - 88);
    } else {
        ctx.fillStyle = '#64748b';
        ctx.font = 'italic 16px sans-serif';
        ctx.fillText('Chưa có dữ liệu hảo cảm — dùng /tangda để tặng đá cho bạn bè!', 42, affY + 56);
    }

    // Section Title: THIÊN THƯỞNG & TƯỜNG THỤY SỞ HỮU
    const secY = 408;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('THIÊN THƯỞNG & TƯỜNG THỤY SỞ HỮU', 28, secY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#f4c95d';
    ctx.font = '600 14px sans-serif';
    ctx.fillText('Tường Thụy = 3 Đá (UR = 6–9 Đá)', W - 30, secY);
    ctx.textAlign = 'left';

    // Divider line
    ctx.fillStyle = 'rgba(244, 201, 93, 0.28)';
    ctx.fillRect(28, secY + 10, W - 56, 1.5);

    if (shownMounts.length === 0) {
        ctx.fillStyle = 'rgba(30, 35, 50, 0.6)';
        drawRoundedRect(ctx, 28, secY + 24, W - 56, 46, 10);
        ctx.fill();
        ctx.fillStyle = '#94a3b8';
        ctx.font = 'italic 16px sans-serif';
        ctx.fillText('Chưa sở hữu Tường Thụy nào — hãy dùng /quay để khai mở Thần Thạch!', 46, secY + 53);
    } else {
        shownMounts.forEach((m, idx) => {
            const ry = secY + 24 + idx * 46;
            ctx.fillStyle = idx % 2 === 0 ? 'rgba(34, 40, 56, 0.9)' : 'rgba(26, 31, 45, 0.9)';
            drawRoundedRect(ctx, 28, ry, W - 56, 38, 9);
            ctx.fill();

            // Golden dot
            ctx.fillStyle = m.tier === 'UR' ? '#f4c95d' : '#fab005';
            ctx.beginPath();
            ctx.arc(46, ry + 19, 6, 0, Math.PI * 2);
            ctx.fill();

            // Code badge [UR01] / [SS03]
            ctx.fillStyle = m.tier === 'UR' ? '#c084fc' : '#f4c95d';
            ctx.font = 'bold 16px sans-serif';
            const tag = `[${m.code}]`;
            ctx.fillText(tag, 62, ry + 25);
            const tagW = ctx.measureText(tag).width;

            // Name
            ctx.fillStyle = '#f1f5f9';
            ctx.font = '500 16px sans-serif';
            ctx.fillText(m.name, 74 + tagW, ry + 25, W - 220);

            // Count right-aligned
            ctx.textAlign = 'right';
            ctx.fillStyle = '#e2e8f0';
            ctx.font = 'bold 16px sans-serif';
            ctx.fillText(`× ${m.count}`, W - 46, ry + 25);
            ctx.textAlign = 'left';
        });
    }

    return canvas.toBuffer('image/png');
}

module.exports = {
    isCanvasAvailable,
    generateProfileCardBuffer
};
