// ============================================================================
// THIÊN THƯỞNG (天赏) - MÔ PHỎNG "THẦN THẠCH GIÁM HOA" CỦA NGHỊCH THỦY HÀN MOBILE
// Chỉ chơi vui: không dùng tiền thật, không liên kết với NetEase.
// Ảnh: link ảnh đăng trên trang chính thức h.163.com (© NetEase).
// ============================================================================
const fs = require('fs');
const path = require('path');
const {
    SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ActionRowBuilder,
    ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, AttachmentBuilder
} = require('discord.js');

const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'gacha.json');
const IMG_DIR = path.join(DATA_DIR, 'gacha_images');
const IMG = 'https://nie.res.netease.com/r/pic/';

// ---------- CẤU HÌNH (bạn chỉnh thoải mái) ----------
const CFG = {
    startTac: 30,        // Thần Tạc tặng người mới
    dailyTac: 20,        // Thần Tạc điểm danh mỗi ngày
    rateThien: 0.004,    // 0,4% (công bố)
    rateKy: 0.04,        // 4% (công bố)
    pityThien: 180,      // chắc chắn Thiên Thưởng (công bố)
    softStart: 160,      // sau 160 lượt tỉ lệ tăng dần (công bố)
    softStep: 0.015,     // mức tăng mỗi lượt: BOT TỰ ĐẶT
    pityKy: 20,          // chắc chắn Kỳ Thưởng (công bố)
    dupStone: 10,        // trùng Kỳ Thưởng -> số Kỳ Thưởng Thạch: BOT TỰ ĐẶT
    kyPrice: 30,         // giá đổi 1 món Kỳ Thưởng: BOT TỰ ĐẶT
    cnyPerPull: 18       // giá 1 lượt trong game (tệ)
};

// ---------- VẬT PHẨM: id: [tên Hán Việt, tên gốc, loại, ảnh] ----------
const ITEMS = {};
function add(id, vi, cn, type, img) {
    ITEMS[id] = { id, vi, cn, type, img: img ? IMG + img : null };
}
// Liệp Báo (04/2026)
add('thuonghon', 'Thương Hồn Truy', '沧魂追', 'Tường Thụy', '20260331/7ac69f87-0d0f-4907-827b-616fcafc3ac9.gif');
add('kimdinh', 'Kim Đình Trì', '金霆驰', 'Tường Thụy', '20260331/82ab18a1-d700-45c2-95f6-188b569eaa7f.gif');
add('xuandinh', 'Xuân Đình Liệp', '春庭猎', 'Tường Thụy', '20260331/50f3d297-a7d2-4664-adc2-8ccc9f7e4e7b.gif');
add('thuthien', 'Thú Thiên Đình', '狩天霆', 'Tường Thụy tiến giai', '20260331/6a64045b-b87a-4be8-a86e-80e9409dc6e8.gif');
add('vutuyet', 'Vu Tuyết Lan / Bạch Dạ Lăng', '发型·芜雪兰/白夜陵', 'Kiểu tóc', '20260331/c6364bdc-8422-49cf-9ceb-ee21d28b4618.png');
// Độc Giác Thú (02/2026)
add('langyen', 'Lăng Yên Du', '绫烟游', 'Tường Thụy', '20260212/f7b0915e-8b96-4ed1-b305-22c5924d5c8c.gif');
add('suongtu', 'Sương Tự Nghênh', '霜序迎', 'Tường Thụy', '20260212/0f5f13e5-d78f-4271-9332-98f18a59b57e.gif');
add('phachquang', 'Phách Quang Thê', '珀光栖', 'Tường Thụy', '20260212/212b125a-4d14-427f-bc44-0a261bb66634.gif');
add('thantinh', 'Thần Tinh Độ', '辰星渡', 'Tường Thụy', '20260212/4d84aabf-1fd8-43aa-9135-d5b335a38b3f.gif');
add('daolo', 'Đào Lộ Huyễn Yên Hiên', '桃露幻烟轩', 'Tường Thụy tiến giai', '20260212/9c49e6c1-a26d-4c52-87e9-0b27184a998d.gif');
add('vucanh', 'Vụ Cảnh', '发型·雾境', 'Kiểu tóc', '20260212/6669a240-6488-47c6-ae4f-aa20840bfbd2.png');
add('thanhdieu', 'Thánh Diệu Huy Quang', '圣曜辉光', 'Ngoại quan vũ khí', null);
add('banco', 'Bàn Cờ · Thập Quang Hội Mộng', '棋盘·拾光绘梦', 'Bàn cờ', '20260212/0f07cdad-dbc5-4aed-8ed9-0633ff460bbc.gif');
add('kyhap', 'Hồng Thải Kỳ Hạp', '拾光誓约·虹彩棋匣', 'Hiệu ứng cờ', '20260212/bfb967c9-ef62-4312-9cd7-fef8be78a5b3.gif');
// Kỳ Lân (10/2024)
add('phannghiep', 'Phần Nghiệp Lân', '焚业麟', 'Tường Thụy', '20240926/49f6f86b-6a27-49b9-922c-32c5af32e9f0.gif');
add('tudinh', 'Tử Đình Lân', '紫霆麟', 'Tường Thụy', '20240926/484c0291-4358-4235-89ed-79500d47df5e.gif');
add('bachhong', 'Bạch Hồng Lân', '白虹麟', 'Tường Thụy', '20240926/cc310a76-cd5d-4553-adb5-f3c61b9b5238.gif');
add('nguxuan', 'Ngự Xuân Lân', '御春麟', 'Tường Thụy', '20240926/18a4251c-2671-4f61-88ac-7ff004e8a639.gif');
add('thanlan', 'Thần Lân Trì Thánh Hiên', '神麟驰圣轩', 'Tường Thụy tiến giai', '20240926/4a2f338e-5ec8-4a67-b05d-7c90114e86be.gif');
add('thienlan', 'Thiên Lân Khu Diễm Liễn', '天麟驱焰辇', 'Tường Thụy tiến giai', '20240926/58680ad4-0b52-4da3-86d5-9107b11564a4.gif');
add('thanhanh', 'Thanh Ảnh Phi Quang', '蜻影飞光', 'Ngoại quan vũ khí', '20240926/74858d6e-c19f-4626-b039-5a1434532fa2.gif');
// Bỉ Ngạn (07/2024)
add('xichhoa', 'Bỉ Ngạn Xích Hoa', '彼岸赤华', 'Tường Thụy', '20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif');
add('phuonghoa', 'Bỉ Ngạn Phương Hoa', '彼岸芳华', 'Tường Thụy', '20240726/1069782b-b16f-4e4c-86b2-e23ca3504042.gif');
add('phandao', 'Phán Đạo Ngục Hỏa', '判道狱火', 'Ngoại quan vũ khí', '20240726/20c6808c-12fe-4169-8ad4-c48a1574cb4d.gif');
add('hovu', 'Hồ Vũ Thanh Khâu', '狐舞青丘', 'Skin tuyệt kỹ', '20240726/795eef25-19f5-4b44-9497-d770fcf154bb.gif');
// Nam Sơn Tuyết (2023) - chưa có ảnh, admin thêm bằng /gacha-admin anh
add('namson', 'Nam Sơn Tuyết', '祥瑞·南山雪', 'Tường Thụy', null);
add('ngockinh', 'Ngọc Kinh Tiên', '祥瑞·玉京仙', 'Tường Thụy', null);
add('cuutuyet', 'Cửu Tuyết', '发型·九雪', 'Kiểu tóc', null);
add('thienthu', 'Thiên Thu', '发型·千秋', 'Kiểu tóc', null);
add('lietthoa', 'Liệt Hỏa Phần Hoang', '烈火焚荒', 'Ngoại quan vũ khí', null);
add('ngukiem', 'Ngự Kiếm', '轻功诀·御剑', 'Khinh công', null);
add('dathien', 'Thiên Thưởng Thạch', '天赏石', 'Đá quý', null);

// Kỳ Thưởng & Phàm Thưởng theo bảng công bố của kỳ Nam Sơn Tuyết (dùng chung mọi kỳ)
const KY = [
    ['Bôn Hồng Xích', '奔虹赤'], ['Yên Cụ · Thương Dực', '鞍具·苍翼'], ['Yên Cụ · Chiến Ưng', '鞍具·战鹰'],
    ['Yên Cụ · Lẫm Vũ', '鞍具·凛羽'], ['An Mộng Sàng · Triều Sinh', '安梦床·潮生'], ['Sương Hàn / Chiết Hồng Phiến', '发型·霜寒/折红扇'],
    ['Thiên Lang / Hy Khúc', '发型·天琅/曦曲'], ['Vân Đạm · Cộng Triều Sinh', '云淡·共潮生'], ['Truy Phong Dực · Ngự Kiếm', '追风翼·御剑'],
    ['Nghĩa Thừa Thiên Cân', '义承千斤'], ['Nguyệt · Đại Diên', '月·玳筵'], ['Giao Hà Yên Vũ', '茭荷烟雨']
].map(([vi, cn], i) => { add(`ky${i + 1}`, vi, cn, 'Kỳ Thưởng', null); return `ky${i + 1}`; });

const PHAM = [
    ['Kỳ Thưởng Thạch', '奇赏石'], ['Loa Đại Nhiễm', '螺黛染'], ['Khinh Dung Nhiễm', '轻容染'], ['Phong Tranh (Diều)', '风筝'],
    ['Diêu Tinh · Lạc Hoa Toàn', '摇星·落花旋'], ['Ánh Nguyệt · Huỳnh Nghê Tinh', '映月·荧霓旌'],
    ['Chiếu Dạ · Hoa Ủng Hương Vụ', '照夜·花拥香雾'], ['Tĩnh Tức Ngưng Đan x15', '静息凝丹']
].map(([vi, cn], i) => { add(`pham${i + 1}`, vi, cn, 'Phàm Thưởng', null); return `pham${i + 1}`; });

// shop: [id, giá Thiên Thưởng Thạch]; need: số thú trong kỳ phải sở hữu trước
const BANNERS = {
    liepbao: {
        name: '🐆 Liệp Báo (04/2026)', color: 0x1ABC9C, mounts: ['thuonghon', 'kimdinh', 'xuandinh'],
        shop: [['thuthien', 3, 1], ['vutuyet', 1]]
    },
    docgiac: {
        name: '🦄 Độc Giác Thú (02/2026)', color: 0xFF8FCB, mounts: ['langyen', 'suongtu', 'phachquang', 'thantinh'],
        shop: [['daolo', 3, 2], ['vucanh', 1], ['thanhdieu', 1], ['banco', 1], ['kyhap', 1]]
    },
    kylan: {
        name: '🔥 Dị Thú Kỳ Lân (10/2024)', color: 0xE67E22, mounts: ['phannghiep', 'tudinh', 'bachhong', 'nguxuan'],
        shop: [['thanlan', 3, 2], ['thienlan', 3, 2], ['thanhanh', 1]]
    },
    bingan: {
        name: '🌺 Bỉ Ngạn (07/2024)', color: 0xC0392B, mounts: ['xichhoa', 'phuonghoa'],
        shop: [['phandao', 1], ['hovu', 1]]
    },
    namson: {
        name: '❄️ Nam Sơn Tuyết (2023)', color: 0x5DADE2, mounts: ['namson', 'ngockinh'],
        shop: [['cuutuyet', 1], ['thienthu', 1], ['lietthoa', 1], ['ngukiem', 1]]
    }
};
const DEFAULT_BANNER = 'liepbao';

// ---------- DỮ LIỆU ----------
function loadDB() {
    if (!fs.existsSync(DB_FILE)) return { users: {} };
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); // lỗi file thì báo, không ghi đè mất dữ liệu
}
function saveDB(db) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE + '.tmp', JSON.stringify(db, null, 2));
    fs.renameSync(DB_FILE + '.tmp', DB_FILE);
}
function getUser(db, guildId, userId) {
    const key = `${guildId}:${userId}`;
    db.users[key] ??= {
        tac: CFG.startTac, thienStone: 0, kyStone: 0, inv: {}, pity: 0, kyPity: 0,
        total: 0, thien: 0, ky: 0, best: null, history: [], lastDaily: null
    };
    return db.users[key];
}

// ---------- LOGIC QUAY ----------
const pick = list => list[Math.floor(Math.random() * list.length)];
const todayVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const own = (u, id) => (u.inv[id] || 0) > 0;
const label = id => `**${ITEMS[id].vi}** (${ITEMS[id].cn})`;

function pullOnce(u, banner) {
    u.total++; u.pity++; u.kyPity++;
    let rate = CFG.rateThien;
    if (u.pity > CFG.softStart) rate += (u.pity - CFG.softStart) * CFG.softStep;
    if (u.pity >= CFG.pityThien) rate = 1;

    const roll = Math.random();
    let tier, id, note = '';
    if (roll < rate) {
        tier = 'thien';
        // Trong 0,4%: 0,36% là Thiên Thưởng Thạch, 0,04% chia đều cho thú cưỡi
        id = Math.random() < 0.9 ? 'dathien' : pick(banner.mounts);
        if (id === 'dathien') u.thienStone++;
        else if (own(u, id)) { u.thienStone += 3; note = 'trùng → +3 Thiên Thưởng Thạch'; }
        else u.inv[id] = 1;
        u.thien++;
        u.best = u.best === null ? u.pity : Math.min(u.best, u.pity);
    } else if (u.kyPity >= CFG.pityKy || roll < rate + CFG.rateKy) {
        tier = 'ky';
        id = pick(KY);
        if (own(u, id)) { u.kyStone += CFG.dupStone; note = `trùng → +${CFG.dupStone} Kỳ Thưởng Thạch`; }
        else u.inv[id] = 1;
        u.ky++;
        u.kyPity = 0;
    } else {
        tier = 'pham';
        id = pick(PHAM);
        if (id === 'pham1') u.kyStone++;
        else u.inv[id] = (u.inv[id] || 0) + 1;
    }
    if (tier !== 'pham') {
        u.history.unshift({ id, tier, at: Date.now(), pity: tier === 'thien' ? u.pity : null });
        u.history = u.history.slice(0, 30);
    }
    if (tier === 'thien') u.pity = 0;
    return { tier, id, note };
}

// ---------- HÌNH ẢNH ----------
function customImage(guildId, itemId) {
    const dir = path.join(IMG_DIR, guildId);
    if (!fs.existsSync(dir)) return null;
    const file = fs.readdirSync(dir).find(f => f.startsWith(`${itemId}.`));
    return file ? path.join(dir, file) : null;
}
function putImage(embed, files, guildId, itemId) {
    const local = customImage(guildId, itemId);
    if (local) {
        const name = path.basename(local);
        if (!files.some(f => f.name === name)) files.push(new AttachmentBuilder(local, { name }));
        embed.setImage(`attachment://${name}`);
    } else if (ITEMS[itemId].img) embed.setImage(ITEMS[itemId].img);
    return embed;
}

// ---------- GIAO DIỆN ----------
const cid = (action, bannerId, uid, arg = '') => `gc|${action}|${bannerId}|${uid}|${arg}`;
const button = (id, text, style = ButtonStyle.Secondary) =>
    new ButtonBuilder().setCustomId(id).setLabel(text).setStyle(style);

function rollRow(bannerId, uid) {
    return new ActionRowBuilder().addComponents(
        button(cid('roll', bannerId, uid, 1), 'Đục 1 lần', ButtonStyle.Primary),
        button(cid('roll', bannerId, uid, 10), 'Đục 10 lần', ButtonStyle.Success),
        button(cid('roll', bannerId, uid, 50), 'Đục 50 lần', ButtonStyle.Danger),
        button(cid('menu', bannerId, uid), '🏠 Menu')
    );
}

function menuPayload(guildId, uid, bannerId) {
    const u = getUser(loadDB(), guildId, uid);
    const b = BANNERS[bannerId];
    const files = [];
    const embed = new EmbedBuilder()
        .setColor(b.color)
        .setTitle(`⛏️ THẦN THẠCH GIÁM HOA · ${b.name}`)
        .setDescription(
            `**Thiên Thưởng của kỳ:**\n${b.mounts.map(id => `• ${label(id)}${own(u, id) ? ' ✅' : ''}`).join('\n')}\n\n` +
            `⛏️ Thần Tạc: **${u.tac}**\n🟡 Thiên Thưởng Thạch: **${u.thienStone}**\n🟣 Kỳ Thưởng Thạch: **${u.kyStone}**\n` +
            `🎯 Bảo hiểm Thiên Thưởng: **${u.pity}/${CFG.pityThien}** · Kỳ Thưởng: **${u.kyPity}/${CFG.pityKy}**`
        )
        .setFooter({ text: 'Mô phỏng cho vui, không dùng tiền thật · Ảnh © NetEase' });
    putImage(embed, files, guildId, b.mounts[0]);

    const select = new StringSelectMenuBuilder()
        .setCustomId(cid('banner', bannerId, uid))
        .setPlaceholder('Chọn kỳ Thiên Thưởng')
        .addOptions(Object.entries(BANNERS).map(([value, x]) => ({ label: x.name, value, default: value === bannerId })));
    const tools = new ActionRowBuilder().addComponents(
        button(cid('shop', bannerId, uid), '🛒 Đổi đá'),
        button(cid('inv', bannerId, uid), '🎒 Kho đồ'),
        button(cid('daily', bannerId, uid), '📅 Điểm danh'),
        button(cid('rates', bannerId, uid), '📜 Tỉ lệ')
    );
    return {
        content: '', embeds: [embed], files, attachments: [],
        components: [new ActionRowBuilder().addComponents(select), rollRow(bannerId, uid), tools]
    };
}

async function doRoll(interaction, bannerId, count) {
    const { guildId, user } = interaction;
    const db = loadDB();
    const u = getUser(db, guildId, user.id);
    if (u.tac < count) {
        return interaction.reply({ content: `❌ Bạn chỉ còn **${u.tac}** Thần Tạc, cần **${count}**. Dùng \`/gacha diem-danh\` nhé!`, ephemeral: true });
    }
    const banner = BANNERS[bannerId];
    u.tac -= count;
    const results = Array.from({ length: count }, () => pullOnce(u, banner));
    saveDB(db); // lưu trước khi chạy hiệu ứng

    const anim = { content: `⛏️ ${user} đang đục đá... ✨`, embeds: [], components: [], attachments: [] };
    if (interaction.isMessageComponent()) await interaction.update(anim);
    else await interaction.reply(anim);
    await sleep(1500);

    const rank = { thien: 0, ky: 1, pham: 2 };
    const icon = { thien: '🌟', ky: '🟣', pham: '⚪' };
    const grouped = new Map();
    for (const r of [...results].sort((a, b) => rank[a.tier] - rank[b.tier])) {
        const key = `${r.id}|${r.note}`;
        grouped.set(key, { ...r, n: (grouped.get(key)?.n || 0) + 1 });
    }
    const lines = [...grouped.values()].map(r =>
        `${icon[r.tier]} ${label(r.id)}${r.n > 1 ? ` ×${r.n}` : ''}${r.note ? ` *(${r.note})*` : ''}`);

    const hasThien = results.some(r => r.tier === 'thien');
    const embed = new EmbedBuilder()
        .setColor(hasThien ? 0xFFD700 : banner.color)
        .setTitle(hasThien ? '🎆 KIM QUANG! RA THIÊN THƯỞNG!' : `Kết quả đục ${count} lần · ${banner.name}`)
        .setDescription(lines.join('\n').slice(0, 4000))
        .setFooter({ text: `Còn ${u.tac} Thần Tạc · Bảo hiểm ${u.pity}/${CFG.pityThien} · Đã đục ${u.total} lần ≈ ${(u.total * CFG.cnyPerPull).toLocaleString('vi-VN')} tệ` });

    const files = [];
    const mounts = [...new Set(results.filter(r => r.tier === 'thien' && r.id !== 'dathien').map(r => r.id))];
    const extra = mounts.map(id => putImage(
        new EmbedBuilder().setColor(0xFFD700).setTitle(`${ITEMS[id].vi} · ${ITEMS[id].cn}`), files, guildId, id));
    // Nếu không ra thú thì minh họa bằng món tốt nhất có ảnh
    const best = results.find(r => r.tier === 'ky') || results[0];
    if (!mounts.length) putImage(embed, files, guildId, best.id);

    return interaction.editReply({
        content: `${user}`, embeds: [embed, ...extra], files, attachments: [],
        components: [rollRow(bannerId, user.id)]
    });
}

function shopPayload(guildId, uid, bannerId) {
    const u = getUser(loadDB(), guildId, uid);
    const b = BANNERS[bannerId];
    const goods = [
        ...b.mounts.map(id => ({ id, price: 3, cur: 'thien' })),
        ...b.shop.map(([id, price, need]) => ({ id, price, need, cur: 'thien' })),
        ...KY.map(id => ({ id, price: CFG.kyPrice, cur: 'ky' }))
    ];
    const select = new StringSelectMenuBuilder()
        .setCustomId(cid('buy', bannerId, uid))
        .setPlaceholder('Chọn vật phẩm muốn đổi')
        .addOptions(goods.filter(g => !own(u, g.id)).slice(0, 25).map(g => ({
            label: ITEMS[g.id].vi,
            value: g.id,
            description: `${g.price} ${g.cur === 'ky' ? 'Kỳ' : 'Thiên'} Thưởng Thạch${g.need ? ` · cần ${g.need} thú trong kỳ` : ''}`
        })));
    const embed = new EmbedBuilder()
        .setColor(b.color)
        .setTitle(`🛒 Thương Điếm Thiên Thưởng · ${b.name}`)
        .setDescription(`🟡 Thiên Thưởng Thạch: **${u.thienStone}** · 🟣 Kỳ Thưởng Thạch: **${u.kyStone}**\nMón đã có sẽ không hiện lại.`);
    const rows = select.options.length ? [new ActionRowBuilder().addComponents(select)] : [];
    rows.push(new ActionRowBuilder().addComponents(button(cid('menu', bannerId, uid), '🏠 Menu')));
    return { content: '', embeds: [embed], components: rows, files: [], attachments: [] };
}

function buy(interaction, bannerId, itemId) {
    const { guildId, user } = interaction;
    const db = loadDB();
    const u = getUser(db, guildId, user.id);
    const b = BANNERS[bannerId];
    const entry = b.shop.find(s => s[0] === itemId);
    const isKy = KY.includes(itemId);
    const price = isKy ? CFG.kyPrice : entry ? entry[1] : b.mounts.includes(itemId) ? 3 : null;
    const wallet = isKy ? 'kyStone' : 'thienStone';
    const need = entry?.[2] || 0;
    const fail = text => interaction.reply({ content: `❌ ${text}`, ephemeral: true });

    if (price === null) return fail('Vật phẩm không thuộc kỳ này.');
    if (own(u, itemId)) return fail('Bạn đã có món này rồi.');
    if (u[wallet] < price) return fail(`Không đủ đá (cần ${price}, đang có ${u[wallet]}).`);
    if (b.mounts.filter(id => own(u, id)).length < need) return fail(`Cần sở hữu ${need} thú cưỡi của kỳ này trước.`);

    u[wallet] -= price;
    u.inv[itemId] = 1;
    saveDB(db);

    const files = [];
    const embed = putImage(new EmbedBuilder()
        .setColor(0xFFD700)
        .setTitle('✅ Đổi thành công')
        .setDescription(`${user} nhận được ${label(itemId)}`), files, guildId, itemId);
    return interaction.update({
        embeds: [embed], files, attachments: [],
        components: [new ActionRowBuilder().addComponents(button(cid('shop', bannerId, user.id), '🛒 Đổi tiếp'), button(cid('menu', bannerId, user.id), '🏠 Menu'))]
    });
}

function inventoryEmbed(guildId, target) {
    const u = getUser(loadDB(), guildId, target.id);
    const owned = Object.keys(u.inv).filter(id => ITEMS[id] && own(u, id));
    const section = (title, test) => {
        const list = owned.filter(id => test(ITEMS[id].type))
            .map(id => `${ITEMS[id].vi}${u.inv[id] > 1 ? ` ×${u.inv[id]}` : ''}`);
        return list.length ? `**${title}** (${list.length})\n${list.join(' · ')}` : null;
    };
    const text = [
        section('🌟 Thiên Thưởng', t => t !== 'Kỳ Thưởng' && t !== 'Phàm Thưởng'),
        section('🟣 Kỳ Thưởng', t => t === 'Kỳ Thưởng'),
        section('⚪ Phàm Thưởng', t => t === 'Phàm Thưởng')
    ].filter(Boolean).join('\n\n');
    return new EmbedBuilder()
        .setColor(0x9B59B6)
        .setTitle(`🎒 Kho đồ của ${target.username}`)
        .setDescription((text || 'Chưa có gì cả.').slice(0, 4000))
        .setFooter({ text: `Thiên Thưởng Thạch: ${u.thienStone} · Kỳ Thưởng Thạch: ${u.kyStone} · Thần Tạc: ${u.tac}` });
}

function ratesEmbed(bannerId) {
    const b = BANNERS[bannerId];
    const each = (0.04 / b.mounts.length).toFixed(3).replace(/0+$/, '');
    return new EmbedBuilder()
        .setColor(b.color)
        .setTitle(`📜 Tỉ lệ & bảo hiểm · ${b.name}`)
        .setDescription(
            `🌟 **Thiên Thưởng 0,4%**: Thiên Thưởng Thạch 0,36%; ${b.mounts.map(id => `${ITEMS[id].vi} ${each}%`).join(', ')}\n` +
            `🟣 **Kỳ Thưởng 4%** · ⚪ **Phàm Thưởng 95,6%**\n\n` +
            `• ${CFG.pityKy} lượt chắc chắn có Kỳ Thưởng.\n• Sau ${CFG.softStart} lượt tỉ lệ Thiên Thưởng tăng dần, lượt ${CFG.pityThien} chắc chắn ra.\n\n` +
            `*Tỉ lệ chung theo bảng công bố năm 2023; cách chia từng thú ở các kỳ khác, mức tăng sau ${CFG.softStart} lượt và giá đổi đá trùng là bot tự đặt.*`
        );
}

function daily(guildId, uid) {
    const db = loadDB();
    const u = getUser(db, guildId, uid);
    if (u.lastDaily === todayVN()) return '⏳ Hôm nay bạn đã điểm danh rồi, mai quay lại nhé!';
    u.lastDaily = todayVN();
    u.tac += CFG.dailyTac;
    saveDB(db);
    return `📅 Điểm danh thành công: **+${CFG.dailyTac}** Thần Tạc (đang có **${u.tac}**).`;
}

// ---------- SLASH COMMANDS ----------
const bannerOption = o => o.setName('ky').setDescription('Kỳ Thiên Thưởng')
    .addChoices(...Object.entries(BANNERS).map(([value, b]) => ({ name: b.name, value })));

const commands = [
    new SlashCommandBuilder().setName('gacha').setDescription('Thiên Thưởng Nghịch Thủy Hàn (mô phỏng)')
        .addSubcommand(s => s.setName('menu').setDescription('Mở bảng Thần Thạch Giám Hoa').addStringOption(bannerOption))
        .addSubcommand(s => s.setName('quay').setDescription('Đục đá')
            .addIntegerOption(o => o.setName('so_lan').setDescription('Số lượt').setRequired(true)
                .addChoices({ name: '1', value: 1 }, { name: '10', value: 10 }, { name: '50', value: 50 }, { name: '180', value: 180 }))
            .addStringOption(bannerOption))
        .addSubcommand(s => s.setName('doi').setDescription('Đổi đá lấy vật phẩm').addStringOption(bannerOption))
        .addSubcommand(s => s.setName('kho').setDescription('Xem kho đồ').addUserOption(o => o.setName('nguoi').setDescription('Xem kho của ai')))
        .addSubcommand(s => s.setName('xem').setDescription('Xem ảnh và thông tin vật phẩm')
            .addStringOption(o => o.setName('vat_pham').setDescription('Gõ tên để tìm').setRequired(true).setAutocomplete(true)))
        .addSubcommand(s => s.setName('diem-danh').setDescription('Nhận Thần Tạc mỗi ngày'))
        .addSubcommand(s => s.setName('lich-su').setDescription('30 lần trúng Kỳ/Thiên Thưởng gần nhất'))
        .addSubcommand(s => s.setName('thong-ke').setDescription('Độ đỏ đen của bạn'))
        .addSubcommand(s => s.setName('bxh').setDescription('Bảng xếp hạng Âu Hoàng của server'))
        .addSubcommand(s => s.setName('ti-le').setDescription('Xem tỉ lệ và bảo hiểm').addStringOption(bannerOption))
        .addSubcommand(s => s.setName('tang').setDescription('Tặng Thiên Thưởng Thạch')
            .addUserOption(o => o.setName('nguoi').setDescription('Người nhận').setRequired(true))
            .addIntegerOption(o => o.setName('so_luong').setDescription('Số đá').setRequired(true).setMinValue(1))),
    new SlashCommandBuilder().setName('gacha-admin').setDescription('Quản trị gacha')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(s => s.setName('cap').setDescription('Cấp Thần Tạc')
            .addUserOption(o => o.setName('nguoi').setDescription('Người nhận').setRequired(true))
            .addIntegerOption(o => o.setName('so_luong').setDescription('Số lượng').setRequired(true).setMinValue(1).setMaxValue(100000)))
        .addSubcommand(s => s.setName('reset').setDescription('Xóa dữ liệu gacha của một người')
            .addUserOption(o => o.setName('nguoi').setDescription('Người bị reset').setRequired(true)))
        .addSubcommand(s => s.setName('anh').setDescription('Thay/thêm ảnh cho vật phẩm')
            .addStringOption(o => o.setName('vat_pham').setDescription('Gõ tên để tìm').setRequired(true).setAutocomplete(true))
            .addAttachmentOption(o => o.setName('file').setDescription('Ảnh chụp trong game (tối đa 8MB)').setRequired(true)))
];

async function handleCommand(interaction) {
    const { guildId, user, options } = interaction;
    const sub = options.getSubcommand();
    const bannerId = options.getString('ky') || DEFAULT_BANNER;

    if (interaction.commandName === 'gacha-admin') {
        if (sub === 'anh') {
            const id = options.getString('vat_pham');
            const file = options.getAttachment('file');
            const ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }[file.contentType];
            if (!ITEMS[id] || !ext || file.size > 8 * 1024 * 1024) {
                return interaction.reply({ content: '❌ Chọn vật phẩm trong gợi ý và ảnh png/jpg/gif/webp dưới 8MB.', ephemeral: true });
            }
            await interaction.deferReply({ ephemeral: true });
            const res = await fetch(file.url);
            if (!res.ok) return interaction.editReply('❌ Không tải được ảnh, thử lại nhé.');
            const buffer = Buffer.from(await res.arrayBuffer());
            const old = customImage(guildId, id);
            if (old) fs.unlinkSync(old);
            fs.mkdirSync(path.join(IMG_DIR, guildId), { recursive: true });
            fs.writeFileSync(path.join(IMG_DIR, guildId, `${id}.${ext}`), buffer);
            return interaction.editReply(`✅ Đã lưu ảnh cho ${label(id)}.`);
        }
        const target = options.getUser('nguoi');
        const db = loadDB();
        if (sub === 'reset') delete db.users[`${guildId}:${target.id}`];
        else getUser(db, guildId, target.id).tac += options.getInteger('so_luong');
        saveDB(db);
        return interaction.reply({ content: `✅ Đã ${sub === 'reset' ? 'reset' : `cấp ${options.getInteger('so_luong')} Thần Tạc cho`} ${target}.`, ephemeral: true });
    }

    if (sub === 'menu') return interaction.reply(menuPayload(guildId, user.id, bannerId));
    if (sub === 'quay') return doRoll(interaction, bannerId, options.getInteger('so_lan'));
    if (sub === 'doi') return interaction.reply(shopPayload(guildId, user.id, bannerId));
    if (sub === 'kho') return interaction.reply({ embeds: [inventoryEmbed(guildId, options.getUser('nguoi') || user)] });
    if (sub === 'ti-le') return interaction.reply({ embeds: [ratesEmbed(bannerId)] });
    if (sub === 'diem-danh') return interaction.reply(daily(guildId, user.id));

    if (sub === 'xem') {
        const id = options.getString('vat_pham');
        if (!ITEMS[id]) return interaction.reply({ content: '❌ Hãy chọn vật phẩm trong danh sách gợi ý.', ephemeral: true });
        const files = [];
        const hasImage = customImage(guildId, id) || ITEMS[id].img;
        const embed = putImage(new EmbedBuilder()
            .setColor(0xFFD700)
            .setTitle(`${ITEMS[id].vi} · ${ITEMS[id].cn}`)
            .setDescription(`Loại: **${ITEMS[id].type}**${hasImage ? '' : '\n*Chưa có ảnh. Admin thêm bằng `/gacha-admin anh`.*'}`), files, guildId, id);
        return interaction.reply({ embeds: [embed], files });
    }

    const db = loadDB();
    const u = getUser(db, guildId, user.id);

    if (sub === 'lich-su') {
        const text = u.history.map(h =>
            `${h.tier === 'thien' ? '🌟' : '🟣'} ${ITEMS[h.id].vi}${h.pity ? ` · lượt ${h.pity}` : ''} · <t:${Math.floor(h.at / 1000)}:R>`).join('\n');
        return interaction.reply({ embeds: [new EmbedBuilder().setTitle('🧾 Lịch sử trúng thưởng').setDescription(text || 'Chưa trúng gì.')] });
    }
    if (sub === 'thong-ke') {
        const avg = u.thien ? Math.round(u.total / u.thien) : '—';
        return interaction.reply({
            embeds: [new EmbedBuilder().setTitle(`📊 Thống kê của ${user.username}`).setDescription(
                `Đã đục: **${u.total}** lần (≈ ${(u.total * CFG.cnyPerPull).toLocaleString('vi-VN')} tệ nếu là game thật)\n` +
                `Thiên Thưởng: **${u.thien}** · Kỳ Thưởng: **${u.ky}**\nTrung bình: **${avg}** lượt/Thiên Thưởng\nMay nhất: **${u.best ?? '—'}** lượt`)]
        });
    }
    if (sub === 'bxh') {
        const top = Object.entries(db.users)
            .filter(([k, v]) => k.startsWith(`${guildId}:`) && v.total > 0)
            .sort(([, a], [, b]) => b.thien - a.thien || a.total - b.total)
            .slice(0, 10)
            .map(([k, v], i) => `${i + 1}. <@${k.split(':')[1]}> · 🌟 ${v.thien} · ${v.total} lượt`);
        return interaction.reply({ embeds: [new EmbedBuilder().setTitle('🏆 Bảng Âu Hoàng').setDescription(top.join('\n') || 'Chưa ai đục đá.')] });
    }
    if (sub === 'tang') {
        const target = options.getUser('nguoi');
        const n = options.getInteger('so_luong');
        if (target.bot || target.id === user.id) return interaction.reply({ content: '❌ Người nhận không hợp lệ.', ephemeral: true });
        if (u.thienStone < n) return interaction.reply({ content: `❌ Bạn chỉ có ${u.thienStone} Thiên Thưởng Thạch.`, ephemeral: true });
        u.thienStone -= n;
        getUser(db, guildId, target.id).thienStone += n;
        saveDB(db);
        return interaction.reply(`🎁 ${user} đã tặng ${target} **${n}** Thiên Thưởng Thạch.`);
    }
}

async function handleComponent(interaction) {
    const [, action, bannerId, uid, arg] = interaction.customId.split('|');
    const { guildId, user } = interaction;
    if (user.id !== uid) {
        return interaction.reply({ content: '⚠️ Đây là bảng của người khác, hãy mở `/gacha menu` của bạn.', ephemeral: true });
    }
    if (action === 'banner') return interaction.update(menuPayload(guildId, uid, interaction.values[0]));
    if (action === 'menu') return interaction.update(menuPayload(guildId, uid, bannerId));
    if (action === 'roll') return doRoll(interaction, bannerId, Number(arg));
    if (action === 'shop') return interaction.update(shopPayload(guildId, uid, bannerId));
    if (action === 'buy') return buy(interaction, bannerId, interaction.values[0]);
    if (action === 'inv') return interaction.reply({ embeds: [inventoryEmbed(guildId, user)], ephemeral: true });
    if (action === 'rates') return interaction.reply({ embeds: [ratesEmbed(bannerId)], ephemeral: true });
    if (action === 'daily') return interaction.reply({ content: daily(guildId, uid), ephemeral: true });
}

// Trả về true nếu interaction thuộc về gacha
async function handleInteraction(interaction) {
    const isCommand = interaction.isChatInputCommand() && ['gacha', 'gacha-admin'].includes(interaction.commandName);
    const isAuto = interaction.isAutocomplete() && ['gacha', 'gacha-admin'].includes(interaction.commandName);
    const isComp = interaction.isMessageComponent() && interaction.customId.startsWith('gc|');
    if (!isCommand && !isAuto && !isComp) return false;

    try {
        if (isAuto) {
            const q = interaction.options.getFocused().toLowerCase();
            await interaction.respond(Object.values(ITEMS)
                .filter(i => `${i.vi} ${i.cn}`.toLowerCase().includes(q))
                .slice(0, 25)
                .map(i => ({ name: `${i.vi} (${i.cn})`, value: i.id })));
        } else if (!interaction.guildId) {
            await interaction.reply({ content: 'Lệnh này chỉ dùng được trong server!', ephemeral: true });
        } else if (isCommand) {
            await handleCommand(interaction);
        } else {
            await handleComponent(interaction);
        }
    } catch (err) {
        console.error('Lỗi gacha:', err);
        if (!isAuto) {
            const msg = { content: '❌ Có lỗi khi xử lý gacha, xem log của bot nhé.', ephemeral: true };
            await (interaction.replied || interaction.deferred ? interaction.followUp(msg) : interaction.reply(msg)).catch(() => {});
        }
    }
    return true;
}

module.exports = { commands, handleInteraction };
