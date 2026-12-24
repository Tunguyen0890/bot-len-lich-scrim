require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    Partials,
    REST,
    Routes,
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ChannelSelectMenuBuilder,
    ChannelType
} = require('discord.js');

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.MessageContent
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.User]
});

// Đường dẫn lưu trữ dữ liệu JSON
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'scrims.json');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadData() {
    if (!fs.existsSync(DATA_FILE)) {
        const defaultData = { guilds: {}, scrims: [], voteReminders: [] };
        fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
        return defaultData;
    }
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (!parsed.guilds) parsed.guilds = {};
    if (!parsed.scrims) parsed.scrims = [];
    if (!parsed.voteReminders) parsed.voteReminders = [];
    return parsed;
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}


// ============================================================
// MODULE GACHA THẦN THẠCH GIÁM HOA (ẢNH GỐC CHÍNH THỨC - NO AI)
// • 100% ảnh/GIF gốc từ VNGGames CDN, NetEase (h.163.com), Douyu, Bilibili
// • KHÔNG cần thư mục assets/ — chỉ cần up 1 file index.js duy nhất!
// • Đã sửa quyền Admin: nhận ADMIN_IDS, Chủ Server, Administrator & ManageGuild
// • Dữ liệu lưu riêng tại ./data/gacha_data.json (không đụng chạm scrims.json)
// ============================================================
const GACHA_DATA_FILE = path.join(DATA_DIR, 'gacha_data.json');
const GACHA_PULL_COST = 180; // 180 Văn Ngọc / lượt
const GACHA_DAILY_JADE = 900; // Điểm danh mỗi ngày
const GACHA_DAILY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const GACHA_START_JADE = 1800; // Tân thủ tặng 1,800 Văn Ngọc

const GACHA_ADMIN_IDS = (process.env.ADMIN_IDS || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);

// Ảnh & GIF GỐC CHÍNH THỨC từ Nghịch Thủy Hàn (VNGGames / NetEase)
const GACHA_IMG_URLS = {
    // GIF Bỉ Ngạn Hoa chính thức từ NetEase (h.163.com)
    gif_bi_ngan: 'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif',
    // Màn hình Xem trước Thiên Thưởng chính thức (VNGGames)
    banner_thien_thuong: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/TinTuc/2025-09-210-cam-1-ty-trong-tay-ban-co-the-choi/naptien2.webp',
    // Tường Thụy Bỉ Ngạn (in-game screenshot)
    bi_ngan_phuong_hoa: 'https://sta-op.douyucdn.cn/douyu-vrp-admin/2023/09/27/67f74ea2eee22ead12c6dff65eca9b56.png',
    // Tường Thụy Bạch Lộc - Nam Sơn Tuyết (in-game screenshot)
    bach_loc: 'https://i1.hdslb.com/bfs/archive/8b3f2093f5f578ef9a020b02a1b41580148a675f.jpg@1280w_720h',
    // Kiểu tóc Thiên Thưởng chính thức (VNGGames)
    toc_thien_thuong: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/News2/2026-11/623-ngoai-trang-ung-long-chuoc-kim/ngoai-trang-0611-14.jpg',
    // Ngoại trang Thiên Thưởng chính thức (VNGGames)
    ngoai_trang_ts: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/NgoaiTrang/2026-02-353-he-lo-danh-sach-ngoai-trang-ra-mat/4.webp',
    // Bối cảnh giang hồ chính thức (VNGGames)
    banner_ky_thuong: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/News/b3.png',
    // Banner sự kiện / shop chính thức (VNGGames)
    banner_shop: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/PhienBan/1-2-3/461-thong-bao-cap-nhat-phien-ban-1-2-3/coverf-16x9.webp'
};

// Bể thưởng đúng theo tooltip Đá Thiên Thưởng & Thưởng Giám Thạch trong video 1.3.2
const GACHA_POOL = {
    TS: [
        { id: 'ts_stone', name: 'Đá Thiên Thưởng', weight: 60, img: 'banner_thien_thuong', tsValue: 1 },
        { id: 'bi_ngan_phuong_hoa', name: 'Tường Thụy: Bỉ Ngạn Phương Hoa', weight: 4, img: 'bi_ngan_phuong_hoa', dupTs: 3 },
        { id: 'pham_tinh_thuc_hoa', name: 'Tường Thụy: Phạm Tinh Thực Hoa', weight: 4, img: 'banner_thien_thuong', dupTs: 3 },
        { id: 'truong_kinh_thien_buc', name: 'Hộp Quà Trướng Kính Thiên Bức', weight: 5, img: 'ngoai_trang_ts', dupTs: 1 },
        { id: 'toc_thuy_mo_tu', name: 'Kiểu Tóc: Thủy Mộ Tư', weight: 6, img: 'toc_thien_thuong', dupTs: 1 },
        { id: 'toc_thien_quan', name: 'Kiểu Tóc: Thiên Quân', weight: 6, img: 'toc_thien_thuong', dupTs: 1 },
        { id: 'duoi_hau', name: 'Phụ Kiện: Đuôi Hầu', weight: 4, img: 'ngoai_trang_ts', dupTs: 1 },
        { id: 'but_hy_ngan_ha', name: 'Bút Hỷ Ngân Hà', weight: 5, img: 'banner_thien_thuong', dupTs: 1 },
        { id: 'quynh_hoa_thanh_ho', name: 'Quỳnh Hoa Thanh Hồ', weight: 4, img: 'ngoai_trang_ts', dupTs: 1 },
        { id: 'bach_loc', name: 'Tường Thụy: Nam Sơn Tuyết (Bạch Lộc)', weight: 2, img: 'bach_loc', dupTs: 3 }
    ],
    QS: [
        { id: 'qs_stone_20', name: 'Đá Kỳ Thưởng x20', weight: 38, img: 'banner_ky_thuong', qsValue: 20 },
        { id: 'qs_stone_60', name: 'Đá Kỳ Thưởng x60', weight: 10, img: 'banner_ky_thuong', qsValue: 60 },
        { id: 'qs_earring', name: 'Bông Tai Hiếm (Kỳ Thưởng)', weight: 12, img: 'toc_thien_thuong', dupQs: 20 },
        { id: 'qs_gentle', name: 'Thú Cưỡi: Thân Sĩ', weight: 8, img: 'bach_loc', dupQs: 30 },
        { id: 'qs_duck', name: 'Thú Cưỡi: Phi Áp', weight: 8, img: 'banner_shop', dupQs: 30 },
        { id: 'qs_cloud', name: 'Tường Thụy: Đằng Vân Trục Nhật', weight: 6, img: 'banner_thien_thuong', dupQs: 45 },
        { id: 'qs_bg', name: 'Hình Nền: Đào Mãn Xuân Hồi', weight: 9, img: 'banner_ky_thuong', dupQs: 18 },
        { id: 'qs_dye_set', name: 'Diệu Nhiễm: Bộ Hoa Khai Thời Tiết', weight: 9, img: 'ngoai_trang_ts', dupQs: 15 }
    ],
    FS: [
        { id: 'fs_khinh_dung', name: 'Nhuộm Khinh Dung', weight: 24, img: 'banner_ky_thuong' },
        { id: 'fs_ngoc_hoa', name: 'Nhuộm Ngọc Hoa', weight: 20, img: 'banner_ky_thuong' },
        { id: 'fs_giai_ngoc_sa', name: 'Giải Ngọc Sa', weight: 16, img: 'banner_ky_thuong' },
        { id: 'fs_tam_hiep_thiep', name: 'Tầm Hiệp Thiếp', weight: 12, img: 'banner_ky_thuong' },
        { id: 'fs_phao_hoa', name: 'Pháo Hoa Đỏ', weight: 10, img: 'gif_bi_ngan' },
        { id: 'fs_noi_cong', name: 'Hộp Báu Nội Công', weight: 10, img: 'banner_ky_thuong' },
        { id: 'fs_ngan_phieu', name: 'Ngân Phiếu x20,000', weight: 8, img: 'banner_ky_thuong' }
    ]
};

const GACHA_SHOP_ITEMS = [
    { id: 'bi_ngan_phuong_hoa', name: 'Tường Thụy: Bỉ Ngạn Phương Hoa', costType: 'TS', cost: 3, img: 'bi_ngan_phuong_hoa' },
    { id: 'pham_tinh_thuc_hoa', name: 'Tường Thụy: Phạm Tinh Thực Hoa', costType: 'TS', cost: 3, img: 'banner_thien_thuong' },
    { id: 'truong_kinh_thien_buc', name: 'Hộp Quà Trướng Kính Thiên Bức', costType: 'TS', cost: 1, img: 'ngoai_trang_ts' },
    { id: 'toc_thuy_mo_tu', name: 'Kiểu Tóc: Thủy Mộ Tư', costType: 'TS', cost: 1, img: 'toc_thien_thuong' },
    { id: 'toc_thien_quan', name: 'Kiểu Tóc: Thiên Quân', costType: 'TS', cost: 1, img: 'toc_thien_thuong' },
    { id: 'but_hy_ngan_ha', name: 'Bút Hỷ Ngân Hà', costType: 'TS', cost: 1, img: 'banner_thien_thuong' },
    { id: 'quynh_hoa_thanh_ho', name: 'Quỳnh Hoa Thanh Hồ', costType: 'TS', cost: 1, img: 'ngoai_trang_ts' },
    { id: 'bach_loc', name: 'Tường Thụy: Nam Sơn Tuyết (Bạch Lộc)', costType: 'TS', cost: 3, img: 'bach_loc' },
    { id: 'dang_van', name: 'Tường Thụy: Đằng Vân Trục Nhật', costType: 'QS', cost: 328, img: 'banner_thien_thuong' },
    { id: 'nen_dao_man', name: 'Hình Nền: Đào Mãn Xuân Hồi', costType: 'QS', cost: 98, img: 'banner_ky_thuong' },
    { id: 'dye_hoa_khai', name: 'Diệu Nhiễm: Bộ Hoa Khai Thời Tiết', costType: 'QS', cost: 48, img: 'ngoai_trang_ts' }
];

const GACHA_CMD_NAMES = new Set([
    'quay', 'diemdanh', 'vi', 'pity', 'tuido', 'shop', 'doi', 'tyle', 'bxh',
    'buff_vanngoc', 'buff_da', 'buff_rate', 'reset_user'
]);

function loadGachaData() {
    if (!fs.existsSync(GACHA_DATA_FILE)) {
        const def = { users: {}, serverBuff: { mult: 1, expiresAt: 0 } };
        fs.writeFileSync(GACHA_DATA_FILE, JSON.stringify(def, null, 2), 'utf8');
        return def;
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(GACHA_DATA_FILE, 'utf8'));
        if (!parsed.users) parsed.users = {};
        if (!parsed.serverBuff) parsed.serverBuff = { mult: 1, expiresAt: 0 };
        return parsed;
    } catch (err) {
        console.error('Lỗi đọc gacha_data.json:', err);
        return { users: {}, serverBuff: { mult: 1, expiresAt: 0 } };
    }
}

function saveGachaData(gdb) {
    fs.writeFileSync(GACHA_DATA_FILE, JSON.stringify(gdb, null, 2), 'utf8');
}

function getGachaUser(gdb, userId) {
    if (!gdb.users[userId]) {
        gdb.users[userId] = {
            vanNgoc: GACHA_START_JADE,
            chiselUnbound: 0,
            chiselBound: 10,
            tsStones: 0,
            qsStones: 0,
            pity: {
                unbound: { ts: 0, qs: 0 },
                bound: { ts: 0, qs: 0 }
            },
            buff: { mult: 1, pullsLeft: 0 },
            totalPulls: 0,
            tsCount: 0,
            qsCount: 0,
            lastDaily: 0,
            inventory: {},
            ownedRare: {}
        };
    }
    return gdb.users[userId];
}

function isGachaAdmin(interaction) {
    if (GACHA_ADMIN_IDS.includes(interaction.user.id)) return true;
    if (interaction.guild?.ownerId === interaction.user.id) return true;
    if (interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) return true;
    if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return true;
    return false;
}

function gachaImgUrl(key) {
    return GACHA_IMG_URLS[key] || GACHA_IMG_URLS.banner_thien_thuong;
}

function gachaWeightedPick(arr) {
    const total = arr.reduce((sum, it) => sum + it.weight, 0);
    let r = Math.random() * total;
    for (const it of arr) {
        r -= it.weight;
        if (r <= 0) return it;
    }
    return arr[0];
}

function getGachaBuffMult(gdb, user) {
    let mult = 1;
    const now = Date.now();
    if (gdb.serverBuff && gdb.serverBuff.expiresAt > now && gdb.serverBuff.mult > 1) {
        mult *= gdb.serverBuff.mult;
    }
    if (user.buff && user.buff.pullsLeft > 0 && user.buff.mult > 1) {
        mult *= user.buff.mult;
    }
    return mult;
}

function getGachaTsChance(pityTs, buffMult = 1) {
    if (pityTs >= 179) return 1.0;
    let base = 0.004;
    if (pityTs >= 159) {
        const steps = pityTs - 158;
        base = Math.min(1.0, 0.004 + steps * 0.0498);
    }
    return Math.min(1.0, base * buffMult);
}

function getGachaQsChance(buffMult = 1) {
    return Math.min(0.6, 0.04 * buffMult);
}

function gachaProgressBar(current, max, len = 10) {
    const filled = Math.min(len, Math.max(0, Math.round((current / max) * len)));
    return '🟨'.repeat(filled) + '⬛'.repeat(len - filled);
}

function gachaRollOnce(gdb, user, poolType) {
    const p = user.pity[poolType];
    const buffMult = getGachaBuffMult(gdb, user);
    const pTs = getGachaTsChance(p.ts, buffMult);
    const pQs = getGachaQsChance(buffMult);
    const r = Math.random();

    let rarity = 'FS';
    let note = '';

    if (p.ts >= 179) {
        rarity = 'TS';
        note = 'Bảo hiểm cứng 180';
    } else if (r < pTs) {
        rarity = 'TS';
        if (buffMult > 1) note = `Buff x${buffMult.toFixed(1)}`;
        else if (p.ts >= 159) note = `Soft Pity (${p.ts + 1})`;
        else note = 'Nổ sớm!';
    } else if (p.qs >= 19) {
        rarity = 'QS';
        note = 'Bảo hiểm Kỳ Thưởng 20';
    } else if (r < pTs + pQs) {
        rarity = 'QS';
        if (buffMult > 1) note = `Buff x${buffMult.toFixed(1)}`;
    }

    if (user.buff && user.buff.pullsLeft > 0) {
        user.buff.pullsLeft -= 1;
        if (user.buff.pullsLeft === 0) user.buff.mult = 1;
    }

    const item = gachaWeightedPick(GACHA_POOL[rarity]);
    user.totalPulls += 1;

    let displayNote = note;
    if (rarity === 'TS') {
        user.tsCount += 1;
        p.ts = 0;
        p.qs += 1;
        if (item.tsValue) {
            user.tsStones += item.tsValue;
        } else if (user.ownedRare[item.id] && item.dupTs) {
            user.tsStones += item.dupTs;
            displayNote = `Trùng → +${item.dupTs} Đá Thiên Thưởng`;
        } else {
            user.ownedRare[item.id] = true;
        }
    } else if (rarity === 'QS') {
        user.qsCount += 1;
        p.ts += 1;
        p.qs = 0;
        if (item.qsValue) {
            user.qsStones += item.qsValue;
        } else if (user.ownedRare[item.id] && item.dupQs) {
            user.qsStones += item.dupQs;
            displayNote = `Trùng → +${item.dupQs} Đá Kỳ Thưởng`;
        } else {
            user.ownedRare[item.id] = true;
        }
    } else {
        p.ts += 1;
        p.qs += 1;
    }

    user.inventory[item.name] = (user.inventory[item.name] || 0) + 1;
    return { rarity, item, note: displayNote, buffMult };
}

function gachaSleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function handleGachaCommand(interaction) {
    const cmd = interaction.commandName;
    const gdb = loadGachaData();

    try {
        if (cmd === 'quay') {
            const count = interaction.options.getInteger('solan', true);
            const poolType = interaction.options.getString('loai') || 'unbound';
            const user = getGachaUser(gdb, interaction.user.id);

            const chiselKey = poolType === 'bound' ? 'chiselBound' : 'chiselUnbound';
            const availChisels = user[chiselKey] || 0;
            const usedChisels = Math.min(availChisels, count);
            const needJade = (count - usedChisels) * GACHA_PULL_COST;

            if (user.vanNgoc < needJade) {
                const missing = needJade - user.vanNgoc;
                return interaction.reply({
                    content: `❌ Không đủ **Văn Ngọc**! Cần thêm **${missing.toLocaleString('vi-VN')} Văn Ngọc** (bạn có **${user.vanNgoc.toLocaleString('vi-VN')}** Văn Ngọc và **${availChisels}** Giám Thạch ${poolType === 'bound' ? 'Khóa' : 'Thường'}).\n💡 Dùng \`/diemdanh\` mỗi ngày hoặc nhờ Admin \`/buff_vanngoc\`.`,
                    ephemeral: true
                });
            }

            await interaction.deferReply();
            user[chiselKey] -= usedChisels;
            user.vanNgoc -= needJade;

            const results = [];
            for (let i = 0; i < count; i++) {
                results.push(gachaRollOnce(gdb, user, poolType));
            }
            saveGachaData(gdb);

            const hasTS = results.some(r => r.rarity === 'TS');
            const hasQS = results.some(r => r.rarity === 'QS');
            const highest = hasTS ? 'TS' : (hasQS ? 'QS' : 'FS');

            // BƯỚC 1: GIF GỐC BỈ NGẠN HOA / HIỆU ỨNG CHỜ
            const waitEmbed = new EmbedBuilder()
                .setTitle(count === 50
                    ? `🔥 ${interaction.user.displayName} — TOÀN LỰC XUẤT THỦ (x50)!`
                    : `⚒️ ${interaction.user.displayName} đang Giám Thạch x${count}...`)
                .setDescription(
                    `Bể: **Thiên Thưởng Kỳ Này — Bỉ Ngạn Phương Hoa** (${poolType === 'bound' ? 'Đục Khóa' : 'Đục Thường'})\n` +
                    `Chi phí: **${usedChisels}** Giám Thạch • **${needJade.toLocaleString('vi-VN')}** Văn Ngọc\n` +
                    `*Đang khai thạch, chờ Thần Thạch Giám Hoa...*`
                )
                .setImage(GACHA_IMG_URLS.gif_bi_ngan)
                .setColor(0xE74C3C);

            await interaction.editReply({ embeds: [waitEmbed] });
            await gachaSleep(1800);

            // BƯỚC 2: HIỂN THỊ KẾT QUẢ + ẢNH GỐC CHÍNH THỨC
            const rank = { TS: 3, QS: 2, FS: 1 };
            const badge = { TS: '🌟 **[THIÊN]**', QS: '🟣 **[KỲ]**', FS: '🔹 `[PHÀM]`' };
            const sorted = [...results].sort((a, b) => rank[b.rarity] - rank[a.rarity]);
            const bestPull = sorted[0];

            const tsGot = results.filter(r => r.rarity === 'TS').length;
            const qsGot = results.filter(r => r.rarity === 'QS').length;

            const rareLines = sorted
                .filter(r => r.rarity !== 'FS')
                .slice(0, 14)
                .map(r => `${badge[r.rarity]} **${r.item.name}**${r.note ? ` *(${r.note})*` : ''}`);

            const fsCounts = {};
            for (const r of sorted.filter(x => x.rarity === 'FS')) {
                fsCounts[r.item.name] = (fsCounts[r.item.name] || 0) + 1;
            }
            const fsSummary = Object.entries(fsCounts)
                .map(([name, qty]) => `\`${name}\` ×${qty}`)
                .join(' • ');

            const descParts = [];
            if (rareLines.length > 0) descParts.push(rareLines.join('\n'));
            if (fsSummary) descParts.push(`\n**Phàm Thưởng:** ${fsSummary}`);

            const color = highest === 'TS' ? 0xF4C95D : (highest === 'QS' ? 0xB197FC : 0x4DABF7);
            const title = highest === 'TS'
                ? `🌟 THƯỞNG GIÁM THẠCH — NỔ ${tsGot} THIÊN THƯỞNG! (${interaction.user.displayName})`
                : (highest === 'QS'
                    ? `✨ THƯỞNG GIÁM THẠCH — ${qsGot} KỲ THƯỞNG (${interaction.user.displayName})`
                    : `🪨 Thưởng Giám Thạch x${count} — ${interaction.user.displayName}`);

            const p = user.pity[poolType];
            const activeMult = getGachaBuffMult(gdb, user);
            const nextChance = (getGachaTsChance(p.ts, activeMult) * 100).toFixed(2);
            const remainTs = 180 - p.ts;

            const resEmbed = new EmbedBuilder()
                .setTitle(title)
                .setDescription(descParts.join('\n'))
                .addFields(
                    {
                        name: '🛡️ Bảo Hiểm Thiên Thưởng',
                        value: `Còn **${remainTs}** lượt chắc chắn nổ (\`${p.ts}/180\` • ${nextChance}%)\n${gachaProgressBar(p.ts, 180, 10)}`,
                        inline: true
                    },
                    {
                        name: '🟣 Bảo Hiểm Kỳ Thưởng',
                        value: `\`${p.qs}/20\`\n${gachaProgressBar(p.qs, 20, 10)}`,
                        inline: true
                    },
                    {
                        name: '💰 Tài nguyên hiện tại',
                        value: `**${user.vanNgoc.toLocaleString('vi-VN')}** Văn Ngọc • **${user.tsStones}** Đá TS • **${user.qsStones}** Đá QS`,
                        inline: false
                    }
                )
                .setImage(gachaImgUrl(bestPull.item.img))
                .setColor(color)
                .setFooter({
                    text: activeMult > 1
                        ? `Đang có Buff nhân phẩm x${activeMult.toFixed(1)}! • Bể ${poolType === 'bound' ? 'Khóa' : 'Thường'}`
                        : `Thần Thạch Giám Hoa • Ảnh gốc Nghịch Thủy Hàn`
                });

            return interaction.editReply({ embeds: [resEmbed] });
        }

        if (cmd === 'diemdanh') {
            const user = getGachaUser(gdb, interaction.user.id);
            const now = Date.now();
            const diff = now - user.lastDaily;
            if (diff < GACHA_DAILY_COOLDOWN_MS) {
                const remainHrs = Math.ceil((GACHA_DAILY_COOLDOWN_MS - diff) / (60 * 60 * 1000));
                return interaction.reply({
                    content: `⏳ Bạn đã điểm danh hôm nay rồi! Quay lại sau **${remainHrs} giờ** nữa nhé.`,
                    ephemeral: true
                });
            }
            user.lastDaily = now;
            user.vanNgoc += GACHA_DAILY_JADE;
            user.chiselBound += 1;
            saveGachaData(gdb);

            const embed = new EmbedBuilder()
                .setTitle('🎁 Điểm Danh Hằng Ngày Thành Công!')
                .setDescription(
                    `• **+${GACHA_DAILY_JADE.toLocaleString('vi-VN')}** Văn Ngọc\n` +
                    `• **+1** Giám Thạch Thần Tạc (Khóa)\n\n` +
                    `Số dư hiện tại: **${user.vanNgoc.toLocaleString('vi-VN')}** Văn Ngọc`
                )
                .setThumbnail(GACHA_IMG_URLS.banner_thien_thuong)
                .setColor(0x38D9A9);
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'vi') {
            const user = getGachaUser(gdb, interaction.user.id);
            const activeMult = getGachaBuffMult(gdb, user);
            const now = Date.now();
            const buffInfo = [];
            if (gdb.serverBuff.expiresAt > now && gdb.serverBuff.mult > 1) {
                const mins = Math.ceil((gdb.serverBuff.expiresAt - now) / 60000);
                buffInfo.push(`Server **x${gdb.serverBuff.mult}** (còn ${mins} phút)`);
            }
            if (user.buff.pullsLeft > 0 && user.buff.mult > 1) {
                buffInfo.push(`Cá nhân **x${user.buff.mult}** (còn ${user.buff.pullsLeft} lượt)`);
            }

            const embed = new EmbedBuilder()
                .setTitle(`💼 Túi Tài Nguyên — ${interaction.user.displayName}`)
                .addFields(
                    { name: '💠 Văn Ngọc', value: `**${user.vanNgoc.toLocaleString('vi-VN')}**`, inline: true },
                    { name: '⚒️ Giám Thạch (Thường)', value: `**${user.chiselUnbound}** cái`, inline: true },
                    { name: '🔒 Giám Thạch (Khóa)', value: `**${user.chiselBound}** cái`, inline: true },
                    { name: '🌟 Đá Thiên Thưởng', value: `**${user.tsStones}** viên`, inline: true },
                    { name: '🟣 Đá Kỳ Thưởng', value: `**${user.qsStones}** viên`, inline: true },
                    { name: '🍀 Buff Hiện Tại', value: buffInfo.length ? buffInfo.join(' • ') : `Không (x${activeMult})`, inline: false }
                )
                .setThumbnail(GACHA_IMG_URLS.banner_thien_thuong)
                .setColor(0xF4C95D);
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'pity') {
            const user = getGachaUser(gdb, interaction.user.id);
            const mult = getGachaBuffMult(gdb, user);
            const u = user.pity.unbound;
            const b = user.pity.bound;

            const embed = new EmbedBuilder()
                .setTitle(`📊 Bảo Hiểm Gacha — ${interaction.user.displayName}`)
                .addFields(
                    {
                        name: 'Đục Thường (Không Khóa)',
                        value: `• Thiên Thưởng: **${u.ts}/180** (còn **${180 - u.ts}** lượt • ${(getGachaTsChance(u.ts, mult) * 100).toFixed(2)}%)\n${gachaProgressBar(u.ts, 180, 10)}\n• Kỳ Thưởng: **${u.qs}/20**`,
                        inline: false
                    },
                    {
                        name: 'Đục Khóa (Giới Hạn)',
                        value: `• Thiên Thưởng: **${b.ts}/180** (còn **${180 - b.ts}** lượt • ${(getGachaTsChance(b.ts, mult) * 100).toFixed(2)}%)\n${gachaProgressBar(b.ts, 180, 10)}\n• Kỳ Thưởng: **${b.qs}/20**`,
                        inline: false
                    }
                )
                .setColor(0x38D9A9)
                .setFooter({ text: `Tổng lượt đã quay: ${user.totalPulls} | Thiên Thưởng: ${user.tsCount} | Kỳ Thưởng: ${user.qsCount}` });
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'tuido') {
            const user = getGachaUser(gdb, interaction.user.id);
            const entries = Object.entries(user.inventory).sort((a, b) => b[1] - a[1]);
            if (!entries.length) {
                return interaction.reply({ content: '🎒 Túi đồ đang trống! Dùng `/quay` để bắt đầu.', ephemeral: true });
            }
            const lines = entries.slice(0, 25).map(([name, qty]) => `• **${name}** × ${qty}`);
            const embed = new EmbedBuilder()
                .setTitle(`🎒 Túi Đồ — ${interaction.user.displayName}`)
                .setDescription(lines.join('\n'))
                .setThumbnail(GACHA_IMG_URLS.ngoai_trang_ts)
                .setColor(0xB197FC)
                .setFooter({ text: `Đá Thiên Thưởng: ${user.tsStones} | Đá Kỳ Thưởng: ${user.qsStones}` });
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'shop') {
            const user = getGachaUser(gdb, interaction.user.id);
            const lines = GACHA_SHOP_ITEMS.map(it => {
                const owned = user.ownedRare[it.id] ? ' ✅ *(Đã sở hữu)*' : '';
                const unit = it.costType === 'TS' ? 'Đá Thiên Thưởng' : 'Đá Kỳ Thưởng';
                return `• **${it.name}** — \`${it.cost}\` ${unit}${owned}`;
            });
            const embed = new EmbedBuilder()
                .setTitle('💎 Tiệm Đổi Thiên Thưởng & Kỳ Thưởng (Bỉ Ngạn Phương Hoa)')
                .setDescription(`${lines.join('\n')}\n\nDùng lệnh \`/doi\` để đổi vật phẩm kèm ảnh gốc!`)
                .setImage(GACHA_IMG_URLS.bi_ngan_phuong_hoa)
                .setColor(0xF4C95D)
                .setFooter({ text: `Bạn đang có: ${user.tsStones} Đá TS | ${user.qsStones} Đá QS` });
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'doi') {
            const itemId = interaction.options.getString('vatpham', true);
            const item = GACHA_SHOP_ITEMS.find(it => it.id === itemId);
            const user = getGachaUser(gdb, interaction.user.id);
            if (!item) return interaction.reply({ content: '❌ Vật phẩm không tồn tại.', ephemeral: true });
            if (user.ownedRare[item.id]) {
                return interaction.reply({ content: `✅ Bạn đã sở hữu **${item.name}** rồi!`, ephemeral: true });
            }
            if (item.costType === 'TS') {
                if (user.tsStones < item.cost) {
                    return interaction.reply({ content: `❌ Không đủ **Đá Thiên Thưởng** (cần ${item.cost}, bạn có ${user.tsStones}).`, ephemeral: true });
                }
                user.tsStones -= item.cost;
            } else {
                if (user.qsStones < item.cost) {
                    return interaction.reply({ content: `❌ Không đủ **Đá Kỳ Thưởng** (cần ${item.cost}, bạn có ${user.qsStones}).`, ephemeral: true });
                }
                user.qsStones -= item.cost;
            }
            user.ownedRare[item.id] = true;
            user.inventory[item.name] = (user.inventory[item.name] || 0) + 1;
            saveGachaData(gdb);

            const embed = new EmbedBuilder()
                .setTitle('🎉 Đổi Thưởng Thành Công!')
                .setDescription(`Bạn đã đổi **${item.name}** với giá **${item.cost} Đá ${item.costType === 'TS' ? 'Thiên Thưởng' : 'Kỳ Thưởng'}**.`)
                .setImage(gachaImgUrl(item.img))
                .setColor(0xF4C95D);
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'tyle') {
            const embed = new EmbedBuilder()
                .setTitle('📜 Công Bố Xác Suất — Thần Thạch Giám Hoa (1.3.2)')
                .addFields(
                    {
                        name: '🌟 Thiên Thưởng (Vàng) — 0.4%',
                        value:
                            '• Bảo hiểm cứng: **180 lượt** (Soft pity từ lượt 160)\n' +
                            '• Gồm: Đá Thiên Thưởng, Tường Thụy: Bỉ Ngạn Phương Hoa, Phạm Tinh Thực Hoa, Hộp Quà Trướng Kính Thiên Bức, Kiểu Tóc Thủy Mộ Tư & Thiên Quân, Đuôi Hầu, Bút Hỷ Ngân Hà, Quỳnh Hoa Thanh Hồ',
                        inline: false
                    },
                    {
                        name: '🟣 Kỳ Thưởng (Tím) — 4.0%',
                        value:
                            '• Bảo hiểm cứng: **20 lượt**\n' +
                            '• Gồm: Đá Kỳ Thưởng x20 / x60, Bông tai hiếm, Thú cưỡi (Thân Sĩ, Phi Áp, Đằng Vân Trục Nhật), Hình nền, Diệu Nhiễm',
                        inline: false
                    },
                    {
                        name: '🔹 Phàm Thưởng (Thường) — 95.6%',
                        value: '• Nhuộm Khinh Dung, Nhuộm Ngọc Hoa, Giải Ngọc Sa, Tầm Hiệp Thiếp, Pháo Hoa Đỏ, Hộp Báu Nội Công, Ngân Phiếu',
                        inline: false
                    },
                    {
                        name: '💰 Chi phí',
                        value: `• **${GACHA_PULL_COST} Văn Ngọc / lượt** (ưu tiên trừ Giám Thạch Thần Tạc nếu có)\n• Bảo hiểm Đục Thường & Đục Khóa tính độc lập`,
                        inline: false
                    }
                )
                .setImage(GACHA_IMG_URLS.banner_thien_thuong)
                .setColor(0xF4C95D);
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'bxh') {
            const top = Object.entries(gdb.users)
                .sort((a, b) => b[1].tsCount - a[1].tsCount || b[1].tsStones - a[1].tsStones)
                .slice(0, 10);
            if (!top.length) {
                return interaction.reply({ content: 'Chưa có ai tham gia Giám Thạch!', ephemeral: true });
            }
            const lines = top.map(
                ([id, u], idx) => `**${idx + 1}.** <@${id}> — 🌟 **${u.tsCount}** Thiên Thưởng | **${u.tsStones}** Đá TS | ${u.totalPulls} lượt`
            );
            const embed = new EmbedBuilder()
                .setTitle('🏆 Bảng Xếp Hạng Nhân Phẩm (Giám Thưởng Thạch)')
                .setDescription(lines.join('\n'))
                .setColor(0xF4C95D);
            return interaction.reply({ embeds: [embed] });
        }

        if (cmd === 'buff_vanngoc') {
            if (!isGachaAdmin(interaction)) {
                return interaction.reply({ content: '⛔ Chỉ Admin (hoặc Chủ server / Quản lý máy chủ) mới dùng được lệnh này!', ephemeral: true });
            }
            const target = interaction.options.getUser('nguoi', true);
            const amount = interaction.options.getInteger('soluong', true);
            const u = getGachaUser(gdb, target.id);
            u.vanNgoc = Math.max(0, u.vanNgoc + amount);
            saveGachaData(gdb);
            return interaction.reply(
                `✅ Admin <@${interaction.user.id}> đã ${amount >= 0 ? 'cộng' : 'trừ'} **${Math.abs(amount).toLocaleString('vi-VN')} Văn Ngọc** cho <@${target.id}>. Số dư mới: **${u.vanNgoc.toLocaleString('vi-VN')} Văn Ngọc**.`
            );
        }

        if (cmd === 'buff_da') {
            if (!isGachaAdmin(interaction)) {
                return interaction.reply({ content: '⛔ Chỉ Admin (hoặc Chủ server / Quản lý máy chủ) mới dùng được lệnh này!', ephemeral: true });
            }
            const target = interaction.options.getUser('nguoi', true);
            const type = interaction.options.getString('loai', true);
            const amount = interaction.options.getInteger('soluong', true);
            const u = getGachaUser(gdb, target.id);
            const labels = {
                ts: ['tsStones', 'Đá Thiên Thưởng'],
                qs: ['qsStones', 'Đá Kỳ Thưởng'],
                chisel: ['chiselUnbound', 'Giám Thạch Thần Tạc (Thường)'],
                chisel_bound: ['chiselBound', 'Giám Thạch Thần Tạc (Khóa)']
            };
            const [key, label] = labels[type];
            u[key] += amount;
            saveGachaData(gdb);
            return interaction.reply(
                `✅ Admin <@${interaction.user.id}> đã tặng **+${amount} ${label}** cho <@${target.id}> (hiện có: **${u[key]}**).`
            );
        }

        if (cmd === 'buff_rate') {
            if (!isGachaAdmin(interaction)) {
                return interaction.reply({ content: '⛔ Chỉ Admin (hoặc Chủ server / Quản lý máy chủ) mới dùng được lệnh này!', ephemeral: true });
            }
            const scope = interaction.options.getString('phamvi', true);
            const mult = interaction.options.getNumber('heso', true);
            const duration = interaction.options.getInteger('thoi_luong', true);

            if (scope === 'server') {
                gdb.serverBuff = {
                    mult,
                    expiresAt: mult <= 1 ? 0 : Date.now() + duration * 60 * 1000
                };
                saveGachaData(gdb);
                return interaction.reply(
                    mult <= 1
                        ? '🔄 Đã tắt Buff nhân phẩm toàn server.'
                        : `🔥 **ADMIN BUFF TOÀN SERVER:** Tỉ lệ Thiên Thưởng & Kỳ Thưởng **x${mult}** trong **${duration} phút**!`
                );
            } else {
                const target = interaction.options.getUser('nguoi');
                if (!target) {
                    return interaction.reply({ content: '⚠️ Vui lòng chọn `nguoi` khi buff cá nhân!', ephemeral: true });
                }
                const u = getGachaUser(gdb, target.id);
                u.buff = {
                    mult,
                    pullsLeft: mult <= 1 ? 0 : duration
                };
                saveGachaData(gdb);
                return interaction.reply(
                    mult <= 1
                        ? `🔄 Đã tắt Buff cá nhân cho <@${target.id}>.`
                        : `🍀 **ADMIN BUFF CÁ NHÂN:** <@${target.id}> nhận tỉ lệ **x${mult}** trong **${duration} lượt quay** tiếp theo!`
                );
            }
        }

        if (cmd === 'reset_user') {
            if (!isGachaAdmin(interaction)) {
                return interaction.reply({ content: '⛔ Chỉ Admin (hoặc Chủ server / Quản lý máy chủ) mới dùng được lệnh này!', ephemeral: true });
            }
            const target = interaction.options.getUser('nguoi', true);
            delete gdb.users[target.id];
            saveGachaData(gdb);
            return interaction.reply(`🔄 Đã đặt lại toàn bộ dữ liệu gacha của <@${target.id}>.`);
        }
    } catch (err) {
        console.error(`Lỗi xử lý lệnh gacha /${cmd}:`, err);
        if (interaction.deferred || interaction.replied) {
            await interaction.followUp({ content: '⚠️ Đã xảy ra lỗi khi xử lý lệnh gacha.', ephemeral: true });
        } else {
            await interaction.reply({ content: '⚠️ Đã xảy ra lỗi khi xử lý lệnh gacha.', ephemeral: true });
        }
    }
}

const gachaCommands = [
    new SlashCommandBuilder()
        .setName('quay')
        .setDescription('Giám Thạch Thần Tạc (Quay x1 / x10 / Toàn Lực Xuất Thủ x50)')
        .addIntegerOption(opt =>
            opt.setName('solan')
                .setDescription('Số lượt quay')
                .setRequired(true)
                .addChoices(
                    { name: 'Quay x1 (180 Văn Ngọc)', value: 1 },
                    { name: 'Quay x10 (1,800 Văn Ngọc)', value: 10 },
                    { name: 'Toàn Lực Xuất Thủ x50 (9,000 Văn Ngọc)', value: 50 }
                ))
        .addStringOption(opt =>
            opt.setName('loai')
                .setDescription('Chọn bể Đục Thường hoặc Đục Khóa')
                .addChoices(
                    { name: 'Đục Thường (Không Khóa)', value: 'unbound' },
                    { name: 'Đục Khóa (Giới Hạn)', value: 'bound' }
                )),

    new SlashCommandBuilder()
        .setName('diemdanh')
        .setDescription('Điểm danh hằng ngày nhận Văn Ngọc & Giám Thạch Thần Tạc'),

    new SlashCommandBuilder()
        .setName('vi')
        .setDescription('Xem số dư Văn Ngọc, Đá Thiên Thưởng, Đá Kỳ Thưởng & Buff hiện tại'),

    new SlashCommandBuilder()
        .setName('pity')
        .setDescription('Xem tiến độ bảo hiểm Thiên Thưởng & Kỳ Thưởng'),

    new SlashCommandBuilder()
        .setName('tuido')
        .setDescription('Xem túi đồ gacha đã quay được'),

    new SlashCommandBuilder()
        .setName('shop')
        .setDescription('Xem Tiệm Đổi Bỉ Ngạn Phương Hoa (Đá Thiên Thưởng & Đá Kỳ Thưởng)'),

    new SlashCommandBuilder()
        .setName('doi')
        .setDescription('Đổi ngoại trang / tường thụy bằng Đá Thiên Thưởng hoặc Đá Kỳ Thưởng')
        .addStringOption(opt =>
            opt.setName('vatpham')
                .setDescription('Chọn vật phẩm muốn đổi')
                .setRequired(true)
                .addChoices(
                    ...GACHA_SHOP_ITEMS.map(it => ({
                        name: `${it.name} (${it.cost} Đá ${it.costType === 'TS' ? 'TS' : 'QS'})`,
                        value: it.id
                    }))
                )),

    new SlashCommandBuilder()
        .setName('tyle')
        .setDescription('Xem xác suất chính thức & vật phẩm Thần Thạch Giám Hoa 1.3.2'),

    new SlashCommandBuilder()
        .setName('bxh')
        .setDescription('Bảng xếp hạng nhân phẩm Thiên Thưởng trong server'),

    new SlashCommandBuilder()
        .setName('buff_vanngoc')
        .setDescription('[ADMIN] Cộng hoặc trừ Văn Ngọc cho người chơi')
        .addUserOption(opt => opt.setName('nguoi').setDescription('Người nhận').setRequired(true))
        .addIntegerOption(opt => opt.setName('soluong').setDescription('Số Văn Ngọc (có thể âm)').setRequired(true)),

    new SlashCommandBuilder()
        .setName('buff_da')
        .setDescription('[ADMIN] Tặng Đá Thiên Thưởng, Đá Kỳ Thưởng hoặc Giám Thạch Thần Tạc')
        .addUserOption(opt => opt.setName('nguoi').setDescription('Người nhận').setRequired(true))
        .addStringOption(opt =>
            opt.setName('loai')
                .setDescription('Loại vật phẩm')
                .setRequired(true)
                .addChoices(
                    { name: 'Đá Thiên Thưởng', value: 'ts' },
                    { name: 'Đá Kỳ Thưởng', value: 'qs' },
                    { name: 'Giám Thạch Thần Tạc (Thường)', value: 'chisel' },
                    { name: 'Giám Thạch Thần Tạc (Khóa)', value: 'chisel_bound' }
                ))
        .addIntegerOption(opt => opt.setName('soluong').setDescription('Số lượng').setRequired(true).setMinValue(1)),

    new SlashCommandBuilder()
        .setName('buff_rate')
        .setDescription('[ADMIN] Buff tỉ lệ nổ Thiên Thưởng & Kỳ Thưởng tạm thời')
        .addStringOption(opt =>
            opt.setName('phamvi')
                .setDescription('Buff cho 1 người chơi hay toàn server')
                .setRequired(true)
                .addChoices(
                    { name: 'Cá nhân (theo số lượt)', value: 'user' },
                    { name: 'Toàn Server (theo số phút)', value: 'server' }
                ))
        .addNumberOption(opt =>
            opt.setName('heso').setDescription('Hệ số nhân tỉ lệ (VD: 2 = x2, 5 = x5, 1 = tắt)').setRequired(true).setMinValue(1).setMaxValue(100))
        .addIntegerOption(opt =>
            opt.setName('thoi_luong').setDescription('Số lượt quay (cá nhân) hoặc số phút (toàn server)').setRequired(true).setMinValue(1))
        .addUserOption(opt => opt.setName('nguoi').setDescription('Người chơi (bắt buộc nếu chọn Cá nhân)')),

    new SlashCommandBuilder()
        .setName('reset_user')
        .setDescription('[ADMIN] Đặt lại toàn bộ dữ liệu gacha của 1 người chơi')
        .addUserOption(opt => opt.setName('nguoi').setDescription('Người chơi cần reset').setRequired(true))
];


// Khai báo Slash Commands
const commands = [
    new SlashCommandBuilder()
        .setName('setup-scrim')
        .setDescription('Cấu hình kênh thông báo và Role Leader nhận ping mở vote Scrim')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option =>
            option.setName('kenh')
                .setDescription('Kênh gửi thông báo nhắc mở vote Scrim')
                .setRequired(true))
        .addRoleOption(option =>
            option.setName('role_leader')
                .setDescription('Role Leader sẽ được tag khi đến giờ mở vote')
                .setRequired(true)),

    new SlashCommandBuilder()
        .setName('them-scrim')
        .setDescription('Note lịch scrim bang chiến mới')
        .addStringOption(option =>
            option.setName('doi_thu')
                .setDescription('Tên bang đối thủ (VD: Bang Thiên Hạ)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('ngay')
                .setDescription('Ngày thi đấu DD/MM/YYYY (VD: 15/12/2026)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('gio')
                .setDescription('Giờ thi đấu HH:mm - 24h (VD: 20:30)')
                .setRequired(true))
        .addNumberOption(option =>
            option.setName('nhac_truoc_ngay')
                .setDescription('Nhắc mở vote trước giờ đánh bao nhiêu ngày? (Mặc định: 3 ngày)')
                .setMinValue(0.1)
                .setMaxValue(30)
                .setRequired(false))
        .addStringOption(option =>
            option.setName('ghi_chu')
                .setDescription('Ghi chú thêm (VD: Đánh BO3, luật cấm chọn...)')
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('lich-scrim')
        .setDescription('Xem bảng lịch scrim bang chiến sắp tới'),

    new SlashCommandBuilder()
        .setName('xoa-scrim')
        .setDescription('Xóa một lịch scrim theo ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('Mã ID của lịch scrim cần xóa')
                .setRequired(true)),

    new SlashCommandBuilder()
        .setName('nhac-vote')
        .setDescription('Tạo lịch nhắc vote bang chiến tự động lặp lại cho Role chỉ định')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addRoleOption(option =>
            option.setName('role')
                .setDescription('Role thành viên sẽ được tag nhắc vote')
                .setRequired(true))
        .addChannelOption(option =>
            option.setName('kenh')
                .setDescription('Kênh gửi thông báo nhắc vote')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('gio')
                .setDescription('Giờ gửi nhắc nhở theo định dạng HH:mm (VD: 19:30)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('noi_dung')
                .setDescription('Nội dung lời nhắc (dùng \\n để xuống dòng)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('kieu_lap')
                .setDescription('Chọn kiểu lặp lại')
                .setRequired(true)
                .addChoices(
                    { name: '🔁 Lặp lại mỗi ngày (1 ngày/lần)', value: 'daily' },
                    { name: '📆 Lặp lại theo các thứ cụ thể trong tuần', value: 'weekdays' },
                    { name: '⏱️ Lặp lại cách N ngày (nhập số ngày ở ô bên cạnh)', value: 'interval' }
                ))
        .addStringOption(option =>
            option.setName('cac_thu')
                .setDescription('Nếu chọn lặp theo thứ: nhập số thứ cách nhau dấu phẩy (VD: 4,7 hoặc 2,4,6,CN)')
                .setRequired(false))
        .addIntegerOption(option =>
            option.setName('so_ngay_lap')
                .setDescription('Nếu chọn lặp cách N ngày: nhập số ngày (VD: 2 = cách 2 ngày nhắc 1 lần)')
                .setMinValue(1)
                .setMaxValue(60)
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('ds-nhac-vote')
        .setDescription('Xem danh sách các lịch nhắc vote tự động đang bật'),

    new SlashCommandBuilder()
        .setName('xoa-nhac-vote')
        .setDescription('Xóa một lịch nhắc vote tự động theo ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('Mã ID của lịch nhắc vote cần xóa')
                .setRequired(true)),

    new SlashCommandBuilder()
        .setName('check-vote')
        .setDescription('Check khảo sát xem ai trong Role đã vote gì, ai chưa vote và ping kèm lời nhắn')
        .addRoleOption(option =>
            option.setName('role')
                .setDescription('Role cần kiểm tra ai chưa bấm khảo sát')
                .setRequired(true))
        .addChannelOption(option =>
            option.setName('kenh_bang_vote')
                .setDescription('Kênh chứa tin nhắn khảo sát / phiếu bầu (bỏ trống = kênh hiện tại)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('id_tin_nhan')
                .setDescription('ID tin nhắn khảo sát (bỏ trống = tự tìm tin nhắn khảo sát gần nhất)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('tieu_de_khao_sat')
                .setDescription('Tên khảo sát hiển thị khi báo cáo và ping (tùy chọn)')
                .setRequired(false))
        .addChannelOption(option =>
            option.setName('kenh_gui_ping')
                .setDescription('Kênh mặc định sẽ gửi ping kèm lời nhắn (có thể đổi lại ở nút bên dưới)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('loi_nhan')
                .setDescription('Lời nhắn kèm theo khi ping người chưa khảo sát (dùng \\n để xuống dòng)')
                .setRequired(false))
        .addBooleanOption(option =>
            option.setName('ping_luon')
                .setDescription('Ping thẳng kèm lời nhắn ngay khi chạy lệnh? (Mặc định: False - hiện nút bấm)')
                .setRequired(false)),
    ...gachaCommands
].map(cmd => cmd.toJSON());

// Đăng ký Slash Commands
const rest = new REST({ version: '10' }).setToken(process.env.TOKEN);
(async () => {
    try {
        console.log('Đang đăng ký Slash Commands...');
        await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: commands });
        console.log('Đăng ký Slash Commands thành công!');
    } catch (error) {
        console.error('Lỗi đăng ký lệnh:', error);
    }
})();

// Bộ nhớ tạm lưu thông tin nút bấm Ping (kênh đích + lời nhắn + danh sách chưa vote)
const pendingCallouts = new Map();

// --- CÁC HÀM TIỆN ÍCH THỜI GIAN (MÚI GIỜ VN UTC+7) ---

function getNowVN() {
    return new Date(Date.now() + 7 * 60 * 60 * 1000);
}

function parseDateTimeVN(dateStr, timeStr) {
    const dateParts = dateStr.trim().split('/');
    const timeParts = timeStr.trim().split(':');

    if (dateParts.length !== 3 || timeParts.length !== 2) return null;

    const day = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const year = parseInt(dateParts[2], 10);
    const hour = parseInt(timeParts[0], 10);
    const minute = parseInt(timeParts[1], 10);

    if (isNaN(day) || isNaN(month) || isNaN(year) || isNaN(hour) || isNaN(minute)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31 || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

    const pad = (n) => n.toString().padStart(2, '0');
    const isoString = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00+07:00`;
    const dateObj = new Date(isoString);

    return isNaN(dateObj.getTime()) ? null : dateObj.getTime();
}

function parseTimeOnly(timeStr) {
    const parts = timeStr.trim().split(':');
    if (parts.length !== 2) return null;
    const hour = parseInt(parts[0], 10);
    const minute = parseInt(parts[1], 10);
    if (isNaN(hour) || isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;
    const pad = (n) => n.toString().padStart(2, '0');
    return { hour, minute, formatted: `${pad(hour)}:${pad(minute)}` };
}

function parseWeekdaysInput(inputStr) {
    if (!inputStr) return [];
    const tokens = inputStr.toUpperCase().split(/[,;\s]+/).filter(Boolean);
    const daysSet = new Set();

    for (const token of tokens) {
        if (token === 'CN' || token === 'CHUNHAT' || token === '8' || token === '0') {
            daysSet.add(0);
        } else {
            const num = parseInt(token.replace(/^T/, ''), 10);
            if (num >= 2 && num <= 7) {
                daysSet.add(num - 1);
            }
        }
    }
    return Array.from(daysSet).sort((a, b) => a - b);
}

function formatWeekdaysVN(daysArray) {
    const map = { 0: 'Chủ Nhật', 1: 'Thứ 2', 2: 'Thứ 3', 3: 'Thứ 4', 4: 'Thứ 5', 5: 'Thứ 6', 6: 'Thứ 7' };
    return daysArray.map(d => map[d]).join(', ');
}

function getTodayDateStringVN() {
    const vn = getNowVN();
    const y = vn.getUTCFullYear();
    const m = String(vn.getUTCMonth() + 1).padStart(2, '0');
    const d = String(vn.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Hàm gửi danh sách ping kèm lời nhắn (tự chia nhỏ nếu vượt quá 2000 ký tự)
async function sendCalloutToChannel(targetChannel, headerText, userIds) {
    const mentionsText = userIds.map(id => `<@${id}>`).join(' ');
    const fullMessage = `${headerText}\n\n${mentionsText}`;

    if (fullMessage.length <= 2000) {
        await targetChannel.send({ content: fullMessage });
    } else {
        await targetChannel.send({ content: headerText });
        let chunk = '';
        for (const id of userIds) {
            const tag = `<@${id}> `;
            if ((chunk + tag).length > 1950) {
                await targetChannel.send({ content: chunk });
                chunk = tag;
            } else {
                chunk += tag;
            }
        }
        if (chunk) await targetChannel.send({ content: chunk });
    }
}

// Hàm thêm nhiều field tự động chia nhỏ nếu vượt quá giới hạn 1024 ký tự của Embed
function appendChunkedField(embed, baseTitle, lines, emptyText = 'Không có') {
    if (!lines || lines.length === 0) {
        embed.addFields({ name: baseTitle, value: emptyText });
        return;
    }

    let currentChunk = '';
    let part = 1;

    for (const line of lines) {
        if ((currentChunk + '\n' + line).length > 1000) {
            embed.addFields({
                name: part === 1 ? baseTitle : `${baseTitle} (tiếp)`,
                value: currentChunk
            });
            currentChunk = line;
            part++;
        } else {
            currentChunk = currentChunk ? `${currentChunk}\n${line}` : line;
        }
    }

    if (currentChunk) {
        embed.addFields({
            name: part === 1 ? baseTitle : `${baseTitle} (tiếp)`,
            value: currentChunk
        });
    }
}

// Kiểm tra tin nhắn có phải khảo sát / phiếu bầu không
function isSurveyMessage(msg) {
    if (!msg) return false;
    if (msg.poll) return true;
    if (msg.reactions && msg.reactions.cache.size > 0) return true;

    const keywords = ['KHẢO SÁT', 'KHAO SAT', 'SURVEY', 'VOTE', 'BÌNH CHỌN', 'BINH CHON', 'BÁO DANH', 'BAO DANH', 'ĐIỂM DANH', 'DIEM DANH'];
    const contentUpper = (msg.content || '').toUpperCase();
    if (keywords.some(kw => contentUpper.includes(kw))) return true;

    for (const emb of msg.embeds || []) {
        const combined = [
            emb.title || '',
            emb.description || '',
            ...(emb.fields || []).map(f => `${f.name} ${f.value}`)
        ].join(' ').toUpperCase();
        if (keywords.some(kw => combined.includes(kw))) return true;
    }

    return false;
}

// Lấy toàn bộ người vote của một đáp án Poll có phân trang để không bị thiếu người
async function fetchAllPollAnswerVoters(answer) {
    const votersMap = new Map();
    let afterId;

    while (true) {
        const options = { limit: 100 };
        if (afterId) options.after = afterId;

        const batch = await answer.fetchVoters(options);
        if (!batch || batch.size === 0) break;

        for (const [id, user] of batch) {
            votersMap.set(id, user);
        }

        if (batch.size < 100) break;
        afterId = batch.lastKey();
        if (!afterId) break;
    }

    return votersMap;
}

// Thu thập toàn bộ người đã bấm khảo sát / vote + chi tiết họ đã chọn đáp án nào
async function collectSurveyVoters(targetMessage) {
    const votedIds = new Set();
    const votedNames = new Set();
    // Map<string, Set<string>>: tên lựa chọn -> tập User ID đã chọn
    const votesByChoice = new Map();

    // 1. Lấy đủ tất cả người đã bấm chọn trên Discord Poll theo từng đáp án
    if (targetMessage.poll && targetMessage.poll.answers) {
        for (const answer of targetMessage.poll.answers.values()) {
            try {
                const answerLabel = answer.text || `Lựa chọn #${answer.id}`;
                if (!votesByChoice.has(answerLabel)) {
                    votesByChoice.set(answerLabel, new Set());
                }

                const voters = await fetchAllPollAnswerVoters(answer);
                for (const [, user] of voters) {
                    if (!user.bot) {
                        votedIds.add(user.id);
                        votesByChoice.get(answerLabel).add(user.id);
                    }
                }
            } catch (pollErr) {
                console.warn('Không thể tải đầy đủ danh sách voter của poll:', pollErr.message);
            }
        }
    }

    // 2. Lấy người đã thả reaction theo từng emoji nếu khảo sát dùng reaction
    if (targetMessage.reactions && targetMessage.reactions.cache.size > 0) {
        for (const reaction of targetMessage.reactions.cache.values()) {
            try {
                const reactLabel = reaction.emoji.toString();
                if (!votesByChoice.has(reactLabel)) {
                    votesByChoice.set(reactLabel, new Set());
                }

                let afterUserId;
                while (true) {
                    const opts = { limit: 100 };
                    if (afterUserId) opts.after = afterUserId;
                    const users = await reaction.users.fetch(opts);
                    if (!users || users.size === 0) break;

                    for (const [, user] of users) {
                        if (!user.bot) {
                            votedIds.add(user.id);
                            votesByChoice.get(reactLabel).add(user.id);
                        }
                    }
                    if (users.size < 100) break;
                    afterUserId = users.lastKey();
                    if (!afterUserId) break;
                }
            } catch (reactErr) {
                console.warn('Không thể tải người thả reaction:', reactErr.message);
            }
        }
    }

    // 3. Lấy mention ID hoặc tên nếu danh sách được liệt kê trong tin nhắn / embed
    let boardText = targetMessage.content || '';
    for (const emb of targetMessage.embeds || []) {
        if (emb.title) boardText += '\n' + emb.title;
        if (emb.description) boardText += '\n' + emb.description;
        if (emb.fields) {
            for (const f of emb.fields) {
                boardText += `\n${f.name}\n${f.value}`;
            }
        }
    }

    for (const match of boardText.matchAll(/<@!?(\d+)>/g)) {
        votedIds.add(match[1]);
    }

    for (const match of boardText.matchAll(/@([^\n(@]+)/g)) {
        const cleanName = match[1].trim().toLowerCase();
        if (cleanName) votedNames.add(cleanName);
    }

    return { votedIds, votedNames, votesByChoice };
}

// Tạo các hàng nút + menu chọn kênh ping dưới Embed kết quả
function buildPingActionRows(calloutId, unvotedCount, targetChannelName) {
    const channelSelectRow = new ActionRowBuilder().addComponents(
        new ChannelSelectMenuBuilder()
            .setCustomId(`select_ping_channel_${calloutId}`)
            .setPlaceholder(`📌 Đổi kênh nhận Ping (Hiện tại: #${targetChannelName})`.slice(0, 100))
            .setChannelTypes([
                ChannelType.GuildText,
                ChannelType.GuildAnnouncement,
                ChannelType.PublicThread,
                ChannelType.PrivateThread
            ])
            .setMinValues(1)
            .setMaxValues(1)
    );

    const buttonRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId(`ping_unvoted_${calloutId}`)
            .setLabel(`📢 Ping kèm lời nhắn (${unvotedCount} người) → #${targetChannelName}`.slice(0, 80))
            .setStyle(ButtonStyle.Danger)
    );

    return [channelSelectRow, buttonRow];
}

// --- XỬ LÝ SLASH COMMANDS ---

client.on('interactionCreate', async interaction => {
    // XỬ LÝ MENU CHỌN KÊNH PING BÊN DƯỚI KẾT QUẢ /check-vote
    if (interaction.isChannelSelectMenu() && interaction.customId.startsWith('select_ping_channel_')) {
        const calloutId = interaction.customId.replace('select_ping_channel_', '');
        const savedInfo = pendingCallouts.get(calloutId);

        if (!savedInfo) {
            return interaction.reply({
                content: '⚠️ Phiên chọn kênh này đã hết hạn (sau 15 phút). Hãy chạy lại `/check-vote` nhé!',
                ephemeral: true
            });
        }

        const selectedChannel = interaction.channels.first();
        if (!selectedChannel || !selectedChannel.isTextBased()) {
            return interaction.reply({ content: '❌ Vui lòng chọn một kênh văn bản hợp lệ!', ephemeral: true });
        }

        savedInfo.targetChannelId = selectedChannel.id;
        savedInfo.targetChannelName = selectedChannel.name;
        pendingCallouts.set(calloutId, savedInfo);

        const updatedRows = buildPingActionRows(calloutId, savedInfo.unvotedIds.length, selectedChannel.name);
        await interaction.update({ components: updatedRows });
        return;
    }

    // XỬ LÝ NÚT BẤM PING KÈM LỜI NHẮN TỪ LỆNH /check-vote
    if (interaction.isButton() && interaction.customId.startsWith('ping_unvoted_')) {
        const calloutId = interaction.customId.replace('ping_unvoted_', '');
        const savedInfo = pendingCallouts.get(calloutId);

        let userIds = savedInfo?.unvotedIds || [];

        // Dự phòng nếu bot vừa restart: chỉ đọc từ các field tiêu đề bắt đầu bằng "⚠️ Chưa bấm khảo sát"
        if (userIds.length === 0) {
            const messageEmbed = interaction.message.embeds[0];
            if (!messageEmbed) {
                return interaction.reply({ content: '❌ Không tìm thấy dữ liệu danh sách chưa bấm khảo sát.', ephemeral: true });
            }
            const unvotedFieldsText = (messageEmbed.fields || [])
                .filter(f => f.name && f.name.startsWith('⚠️ Chưa bấm khảo sát'))
                .map(f => f.value)
                .join('\n');

            userIds = Array.from(new Set(
                [...unvotedFieldsText.matchAll(/<@!?(\d+)>/g)].map(m => m[1])
            ));
        }

        if (userIds.length === 0) {
            return interaction.reply({ content: '✅ Không có ai trong danh sách chưa bấm khảo sát!', ephemeral: true });
        }

        const targetChannelId = savedInfo?.targetChannelId || interaction.channelId;
        const customMessage = savedInfo?.customMessage || 'Anh em có tên dưới đây vào bấm khảo sát giúp mình nha!';
        const boardLink = savedInfo?.boardLink || '';
        const surveyTitle = savedInfo?.surveyTitle || '';

        let targetChannel = interaction.channel;
        try {
            targetChannel = await client.channels.fetch(targetChannelId);
        } catch {
            return interaction.reply({ content: `❌ Không truy cập được kênh nhận ping (<#${targetChannelId}>).`, ephemeral: true });
        }

        const disabledRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ping_done')
                .setLabel(`✅ Đã ping kèm lời nhắn (${userIds.length} người) → #${targetChannel.name}`.slice(0, 80))
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true)
        );

        await interaction.update({ components: [disabledRow] });

        const titleLine = surveyTitle ? `\n📌 **Khảo sát:** **${surveyTitle}**` : '';
        const linkLine = boardLink ? `\n📋 **Link khảo sát:** ${boardLink}` : '';
        const header = `📢 **NHẮC BẤM KHẢO SÁT** (Bởi <@${interaction.user.id}>):${titleLine}\n💬 **Lời nhắn:** ${customMessage}${linkLine}`;

        await sendCalloutToChannel(targetChannel, header, userIds);
        pendingCallouts.delete(calloutId);

        if (targetChannel.id !== interaction.channelId) {
            await interaction.followUp({
                content: `✅ Đã gửi ping kèm lời nhắn tới **${userIds.length}** thành viên chưa bấm khảo sát tại kênh <#${targetChannel.id}>!`,
                ephemeral: true
            });
        }
        return;
    }

    if (!interaction.isChatInputCommand()) return;

    if (GACHA_CMD_NAMES.has(interaction.commandName)) {
        return handleGachaCommand(interaction);
    }

    const data = loadData();
    const guildId = interaction.guildId;

    if (!guildId) {
        return interaction.reply({ content: 'Lệnh này chỉ dùng được trong server!', ephemeral: true });
    }

    // 1. /setup-scrim
    if (interaction.commandName === 'setup-scrim') {
        const channel = interaction.options.getChannel('kenh');
        const role = interaction.options.getRole('role_leader');

        if (!channel.isTextBased()) {
            return interaction.reply({ content: '❌ Vui lòng chọn một kênh văn bản (Text Channel)!', ephemeral: true });
        }

        data.guilds[guildId] = {
            channelId: channel.id,
            leaderRoleId: role.id
        };
        saveData(data);

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('⚙️ CẤU HÌNH HỆ THỐNG SCRIM THÀNH CÔNG')
            .setDescription('━━━━━━━━━━━━━━━━━━━━━━')
            .addFields(
                { name: '📢 Kênh nhận thông báo', value: `<#${channel.id}>`, inline: true },
                { name: '👑 Role Leader nhận ping', value: `<@&${role.id}>`, inline: true }
            )
            .setFooter({ text: 'Dùng /them-scrim để lên lịch kèo đấu mới' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 2. /them-scrim
    if (interaction.commandName === 'them-scrim') {
        const guildConfig = data.guilds[guildId];
        if (!guildConfig) {
            return interaction.reply({
                content: '⚠️ Server chưa cấu hình kênh và Role Leader! Hãy dùng lệnh `/setup-scrim` trước.',
                ephemeral: true
            });
        }

        const opponent = interaction.options.getString('doi_thu');
        const dateStr = interaction.options.getString('ngay');
        const timeStr = interaction.options.getString('gio');
        const remindBeforeDays = interaction.options.getNumber('nhac_truoc_ngay') ?? 3;
        const note = interaction.options.getString('ghi_chu') || 'Không có ghi chú';

        const matchTimestamp = parseDateTimeVN(dateStr, timeStr);
        if (!matchTimestamp) {
            return interaction.reply({
                content: '❌ Sai định dạng ngày hoặc giờ!\n• **Ngày:** `DD/MM/YYYY` (VD: `15/12/2026`)\n• **Giờ:** `HH:mm` (VD: `20:30`)',
                ephemeral: true
            });
        }

        if (matchTimestamp <= Date.now()) {
            return interaction.reply({ content: '❌ Thời gian thi đấu phải nằm ở tương lai!', ephemeral: true });
        }

        const remindTimestamp = matchTimestamp - (remindBeforeDays * 24 * 60 * 60 * 1000);
        const scrimId = Math.random().toString(36).substring(2, 7).toUpperCase();
        const alreadyPastRemind = remindTimestamp <= Date.now();

        const newScrim = {
            id: scrimId,
            guildId: guildId,
            opponent: opponent,
            matchTimestamp: matchTimestamp,
            remindTimestamp: remindTimestamp,
            remindBeforeDays: remindBeforeDays,
            note: note,
            notified: alreadyPastRemind,
            createdBy: interaction.user.id
        };

        data.scrims.push(newScrim);
        saveData(data);

        const matchUnix = Math.floor(matchTimestamp / 1000);
        const remindUnix = Math.floor(remindTimestamp / 1000);

        const remindDisplay = alreadyPastRemind
            ? `⚠️ **Kèo gấp** (Đã qua mốc trước ${remindBeforeDays} ngày — Leader chủ động mở vote ngay nhé!)`
            : `🔔 <t:${remindUnix}:F>\n*(Trước giờ đánh ${remindBeforeDays} ngày • <t:${remindUnix}:R>)*`;

        const embed = new EmbedBuilder()
            .setColor(0xF39C12)
            .setTitle(`⚔️ KÈO SCRIM MỚI • ID: \`${scrimId}\``)
            .setDescription(
                `🆚 **Đối thủ:** **${opponent}**\n` +
                `━━━━━━━━━━━━━━━━━━━━━━\n` +
                `🗓️ **Thời gian thi đấu:**\n` +
                `> <t:${matchUnix}:F> (<t:${matchUnix}:R>)\n\n` +
                `🗳️ **Lịch nhắc mở Vote:**\n` +
                `> ${remindDisplay}\n\n` +
                `📝 **Ghi chú:** *${note}*`
            )
            .setFooter({ text: `Lên lịch bởi ${interaction.user.username}` })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 3. /lich-scrim
    if (interaction.commandName === 'lich-scrim') {
        const now = Date.now();
        const upcomingScrims = data.scrims
            .filter(s => s.guildId === guildId && s.matchTimestamp > (now - 3600000))
            .sort((a, b) => a.matchTimestamp - b.matchTimestamp);

        if (upcomingScrims.length === 0) {
            const emptyEmbed = new EmbedBuilder()
                .setColor(0x95A5A6)
                .setTitle('📅 BẢNG LỊCH SCRIM BANG CHIẾN')
                .setDescription('📭 Hiện tại chưa có kèo scrim nào sắp diễn ra.\nDùng `/them-scrim` để thêm kèo mới!');
            return interaction.reply({ embeds: [emptyEmbed] });
        }

        const blocks = upcomingScrims.map((s, idx) => {
            const matchUnix = Math.floor(s.matchTimestamp / 1000);
            const remindUnix = Math.floor(s.remindTimestamp / 1000);
            const daysLabel = s.remindBeforeDays ?? 3;

            const voteBadge = s.notified
                ? `🟢 **Đã mở / tới hạn vote**`
                : `🟡 **Nhắc vote:** <t:${remindUnix}:d> lúc <t:${remindUnix}:t> *(trước ${daysLabel} ngày)*`;

            const noteLine = (s.note && s.note !== 'Không có ghi chú' && s.note !== 'Không có')
                ? `\n> 📝 *${s.note}*`
                : '';

            return (
                `### ${idx + 1}. 🆚 ${s.opponent}  \`[ID: ${s.id}]\`\n` +
                `> ⏰ **Giờ đánh:** <t:${matchUnix}:F> (<t:${matchUnix}:R>)\n` +
                `> 🗳️ ${voteBadge}` +
                noteLine
            );
        });

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('⚔️ BẢNG LỊCH SCRIM BANG CHIẾN SẮP TỚI')
            .setDescription(
                `📌 **Tổng số kèo:** \`${upcomingScrims.length} trận\`\n` +
                `━━━━━━━━━━━━━━━━━━━━━━\n` +
                blocks.join('\n\n')
            )
            .setFooter({ text: 'Dùng /xoa-scrim [ID] để xóa kèo đã xong hoặc hủy' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 4. /xoa-scrim
    if (interaction.commandName === 'xoa-scrim') {
        const idToDelete = interaction.options.getString('id').trim().toUpperCase();
        const index = data.scrims.findIndex(s => s.guildId === guildId && s.id === idToDelete);

        if (index === -1) {
            return interaction.reply({ content: `❌ Không tìm thấy lịch scrim nào có ID \`${idToDelete}\`.`, ephemeral: true });
        }

        const removed = data.scrims.splice(index, 1)[0];
        saveData(data);

        return interaction.reply({ content: `🗑️ Đã xóa lịch scrim đối đầu với **${removed.opponent}** (ID: \`${idToDelete}\`).` });
    }

    // 5. /nhac-vote
    if (interaction.commandName === 'nhac-vote') {
        const role = interaction.options.getRole('role');
        const channel = interaction.options.getChannel('kenh');
        const timeStr = interaction.options.getString('gio');
        const rawContent = interaction.options.getString('noi_dung');
        const repeatType = interaction.options.getString('kieu_lap');
        const weekdaysRaw = interaction.options.getString('cac_thu');
        const intervalDays = interaction.options.getInteger('so_ngay_lap');

        if (!channel.isTextBased()) {
            return interaction.reply({ content: '❌ Vui lòng chọn kênh văn bản (Text Channel)!', ephemeral: true });
        }

        const parsedTime = parseTimeOnly(timeStr);
        if (!parsedTime) {
            return interaction.reply({ content: '❌ Sai định dạng giờ! Vui lòng nhập theo kiểu `HH:mm` (VD: `19:30` hoặc `08:00`).', ephemeral: true });
        }

        let weekdays = [];
        let interval = 1;
        let repeatDesc = '';

        if (repeatType === 'daily') {
            repeatDesc = '🔁 Hàng ngày (Mỗi 1 ngày)';
        } else if (repeatType === 'weekdays') {
            weekdays = parseWeekdaysInput(weekdaysRaw);
            if (weekdays.length === 0) {
                return interaction.reply({
                    content: '❌ Bạn đã chọn lặp theo thứ, vui lòng nhập ô `cac_thu`!\nVí dụ: `4,7` (Thứ 4 và Thứ 7) hoặc `2,4,6,CN`.',
                    ephemeral: true
                });
            }
            repeatDesc = `📆 Cố định vào: **${formatWeekdaysVN(weekdays)}**`;
        } else if (repeatType === 'interval') {
            if (!intervalDays || intervalDays < 1) {
                return interaction.reply({
                    content: '❌ Bạn đã chọn lặp cách N ngày, vui lòng nhập số ngày vào ô `so_ngay_lap` (VD: `2` hoặc `3`).',
                    ephemeral: true
                });
            }
            interval = intervalDays;
            repeatDesc = `⏱️ Lặp lại mỗi **${interval} ngày**`;
        }

        const content = rawContent.replace(/\\n/g, '\n');
        const reminderId = Math.random().toString(36).substring(2, 7).toUpperCase();
        const todayStr = getTodayDateStringVN();

        const newReminder = {
            id: reminderId,
            guildId: guildId,
            roleId: role.id,
            channelId: channel.id,
            hour: parsedTime.hour,
            minute: parsedTime.minute,
            timeFormatted: parsedTime.formatted,
            content: content,
            repeatType: repeatType,
            weekdays: weekdays,
            intervalDays: interval,
            anchorDateVN: todayStr,
            lastTriggeredDateVN: null,
            createdBy: interaction.user.id
        };

        data.voteReminders.push(newReminder);
        saveData(data);

        const embed = new EmbedBuilder()
            .setColor(0x9B59B6)
            .setTitle(`🔔 ĐÃ TẠO LỊCH NHẮC VOTE TỰ ĐỘNG • ID: \`${reminderId}\``)
            .setDescription(
                `━━━━━━━━━━━━━━━━━━━━━━\n` +
                `👥 **Role được nhắc:** <@&${role.id}>\n` +
                `📢 **Kênh gửi:** <#${channel.id}>\n` +
                `⏰ **Khung giờ nhắc:** \`${parsedTime.formatted}\` *(Giờ VN)*\n` +
                `🔄 **Chu kỳ lặp lại:** ${repeatDesc}\n` +
                `━━━━━━━━━━━━━━━━━━━━━━\n` +
                `💬 **Nội dung tin nhắn:**\n${content}`
            )
            .setFooter({ text: 'Dùng /ds-nhac-vote để xem tất cả lịch nhắc đang chạy' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 6. /ds-nhac-vote
    if (interaction.commandName === 'ds-nhac-vote') {
        const list = data.voteReminders.filter(r => r.guildId === guildId);
        if (list.length === 0) {
            return interaction.reply({ content: '📭 Server chưa có lịch nhắc vote tự động nào. Dùng `/nhac-vote` để tạo!' });
        }

        const blocks = list.map((r, i) => {
            let cycle = '🔁 Hàng ngày';
            if (r.repeatType === 'weekdays') cycle = `📆 ${formatWeekdaysVN(r.weekdays)}`;
            if (r.repeatType === 'interval') cycle = `⏱️ Mỗi ${r.intervalDays} ngày`;

            return (
                `### ${i + 1}. ID: \`${r.id}\` • Lúc \`${r.timeFormatted}\`\n` +
                `> 👥 **Role:** <@&${r.roleId}> | 📢 **Kênh:** <#${r.channelId}>\n` +
                `> 🔄 **Lặp lại:** ${cycle}\n` +
                `> 💬 **Nội dung:** ${r.content.replace(/\n/g, ' ')}`
            );
        });

        const embed = new EmbedBuilder()
            .setColor(0x9B59B6)
            .setTitle('📋 DANH SÁCH LỊCH NHẮC VOTE TỰ ĐỘNG')
            .setDescription(blocks.join('\n\n'))
            .setFooter({ text: 'Dùng /xoa-nhac-vote [ID] để tắt lịch nhắc' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 7. /xoa-nhac-vote
    if (interaction.commandName === 'xoa-nhac-vote') {
        const idToDelete = interaction.options.getString('id').trim().toUpperCase();
        const index = data.voteReminders.findIndex(r => r.guildId === guildId && r.id === idToDelete);

        if (index === -1) {
            return interaction.reply({ content: `❌ Không tìm thấy lịch nhắc vote có ID \`${idToDelete}\`.`, ephemeral: true });
        }

        data.voteReminders.splice(index, 1);
        saveData(data);

        return interaction.reply({ content: `🗑️ Đã xóa lịch nhắc vote tự động ID \`${idToDelete}\`.` });
    }

    // ==========================================
    // 8. LỆNH /check-vote (CHECK KHẢO SÁT + HIỂN THỊ VOTE GÌ + CHỌN KÊNH Ở NÚT PING)
    // ==========================================
    if (interaction.commandName === 'check-vote') {
        await interaction.deferReply();

        const targetRole = interaction.options.getRole('role');
        const boardChannel = interaction.options.getChannel('kenh_bang_vote') || interaction.channel;
        const messageIdInput = interaction.options.getString('id_tin_nhan')?.trim();
        const surveyTitleInput = interaction.options.getString('tieu_de_khao_sat')?.trim();
        const pingTargetChannel = interaction.options.getChannel('kenh_gui_ping') || interaction.channel;
        const rawCallout = interaction.options.getString('loi_nhan');
        const pingImmediately = interaction.options.getBoolean('ping_luon') ?? false;
        const customCallout = rawCallout
            ? rawCallout.replace(/\\n/g, '\n')
            : 'Anh em có tên bên dưới vào bấm khảo sát giúp mình nha!';

        if (!boardChannel.isTextBased()) {
            return interaction.editReply('❌ `kenh_bang_vote` phải là kênh văn bản (Text Channel)!');
        }
        if (!pingTargetChannel.isTextBased()) {
            return interaction.editReply('❌ `kenh_gui_ping` phải là kênh văn bản (Text Channel)!');
        }

        let currentStep = 'Khởi tạo lệnh';

        try {
            // Bước 1: Tải danh sách thành viên trong server theo Role chỉ định
            currentStep = 'Tải danh sách thành viên từ server (guild.members.fetch)';
            try {
                await interaction.guild.members.fetch({ time: 15000 });
            } catch (fetchErr) {
                console.warn('Cảnh báo members.fetch:', fetchErr.message);
                if (interaction.guild.members.cache.size <= 1) {
                    throw fetchErr;
                }
            }

            const roleMembers = targetRole.members.filter(m => !m.user.bot);

            if (roleMembers.size === 0) {
                return interaction.editReply(`⚠️ Không tìm thấy thành viên nào (không tính bot) đang giữ role <@&${targetRole.id}>.`);
            }

            // Bước 2: Lấy tin nhắn khảo sát / phiếu bầu tại kênh chỉ định
            currentStep = `Đọc tin nhắn khảo sát tại kênh #${boardChannel.name}`;
            let targetMessage = null;
            if (messageIdInput) {
                try {
                    targetMessage = await boardChannel.messages.fetch(messageIdInput);
                } catch (msgErr) {
                    return interaction.editReply(
                        `❌ Không đọc được tin nhắn có ID \`${messageIdInput}\` trong kênh <#${boardChannel.id}>!\n` +
                        `• **Chi tiết lỗi:** \`${msgErr.message}\` (Code: \`${msgErr.code || 'N/A'}\`)\n` +
                        `• **Gợi ý:** Kiểm tra đúng kênh chứa khảo sát và đảm bảo bot có quyền **Xem kênh + Đọc lịch sử tin nhắn** ở kênh <#${boardChannel.id}>.`
                    );
                }
            } else {
                const recentMessages = await boardChannel.messages.fetch({ limit: 40 });
                targetMessage =
                    recentMessages.find(m => isSurveyMessage(m)) ||
                    recentMessages.find(m => (m.content && m.content.trim().length > 0) || (m.embeds && m.embeds.length > 0) || m.poll);

                if (!targetMessage) {
                    return interaction.editReply(`❌ Không tìm thấy tin nhắn khảo sát / phiếu bầu nào trong 40 tin nhắn gần nhất của kênh <#${boardChannel.id}>. Hãy copy ID tin nhắn và dán vào ô \`id_tin_nhan\`!`);
                }
            }

            // Bước 3: Kiểm tra ai trong Role đã bấm khảo sát (và vote gì) / chưa bấm khảo sát
            currentStep = 'Kiểm tra danh sách người đã bấm khảo sát';
            const { votedIds, votedNames, votesByChoice } = await collectSurveyVoters(targetMessage);

            const votedMembers = [];
            const unvotedMembers = [];

            roleMembers.forEach(member => {
                const isIdMatched = votedIds.has(member.id);
                const displayNameLower = member.displayName.toLowerCase();
                const usernameLower = member.user.username.toLowerCase();
                const globalNameLower = (member.user.globalName || '').toLowerCase();
                const isNameMatched =
                    votedNames.has(displayNameLower) ||
                    votedNames.has(usernameLower) ||
                    (globalNameLower && votedNames.has(globalNameLower));

                if (isIdMatched || isNameMatched) {
                    votedMembers.push(member);
                } else {
                    unvotedMembers.push(member);
                }
            });

            // Bước 4: Tạo Embed kết quả khảo sát (kèm chi tiết từng lựa chọn của người đã vote)
            currentStep = 'Tạo và gửi bảng kết quả Embed';
            const surveyTitle =
                surveyTitleInput ||
                targetMessage.poll?.question?.text ||
                targetMessage.embeds?.[0]?.title ||
                'Khảo sát / Phiếu bầu';
            const boardLink = `https://discord.com/channels/${guildId}/${boardChannel.id}/${targetMessage.id}`;

            const embed = new EmbedBuilder()
                .setColor(unvotedMembers.length === 0 ? 0x2ECC71 : 0xE74C3C)
                .setTitle('📊 KẾT QUẢ CHECK KHẢO SÁT THEO ROLE')
                .setDescription(
                    `📌 **Khảo sát:** **${surveyTitle}**\n` +
                    `🎯 **Role kiểm tra:** <@&${targetRole.id}>\n` +
                    `📂 **Kênh khảo sát:** <#${boardChannel.id}> • [Mở tin nhắn](${boardLink})\n` +
                    `📢 **Kênh nhận Ping mặc định:** <#${pingTargetChannel.id}>\n` +
                    `💬 **Lời nhắn kèm theo:** *${customCallout.replace(/\n/g, ' ')}*\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `👥 **Tổng quân số Role:** \`${roleMembers.size}\` người\n` +
                    `✅ **Đã bấm khảo sát:** \`${votedMembers.length}\` người\n` +
                    `❌ **Chưa bấm khảo sát:** \`${unvotedMembers.length}\` người`
                )
                .setTimestamp();

            // Hiển thị chi tiết những người trong Role đã vote từng đáp án nào
            if (votesByChoice.size > 0) {
                for (const [choiceLabel, choiceUserIds] of votesByChoice.entries()) {
                    const roleVotersForChoice = votedMembers.filter(m => choiceUserIds.has(m.id));
                    const voterLines = roleVotersForChoice.map((m, idx) => `${idx + 1}. <@${m.id}>`);
                    appendChunkedField(
                        embed,
                        `✅ Đã vote: ${choiceLabel} (${roleVotersForChoice.length} người)`,
                        voterLines,
                        '*Chưa có ai trong role chọn mục này*'
                    );
                }
            } else if (votedMembers.length > 0) {
                const votedLines = votedMembers.map((m, idx) => `${idx + 1}. <@${m.id}>`);
                appendChunkedField(
                    embed,
                    `✅ Đã bấm khảo sát (${votedMembers.length} người)`,
                    votedLines
                );
            }

            if (unvotedMembers.length === 0) {
                embed.addFields({
                    name: '🎉 Đủ 100%!',
                    value: `Tất cả thành viên thuộc role <@&${targetRole.id}> đều đã bấm khảo sát!`
                });
                return interaction.editReply({ embeds: [embed] });
            }

            const unvotedTags = unvotedMembers.map((m, idx) => `${idx + 1}. <@${m.id}>`);
            appendChunkedField(
                embed,
                `⚠️ Chưa bấm khảo sát (${unvotedMembers.length} người)`,
                unvotedTags
            );

            const unvotedIds = unvotedMembers.map(m => m.id);

            if (pingImmediately) {
                await interaction.editReply({ embeds: [embed] });

                const header = `📢 **NHẮC BẤM KHẢO SÁT (${surveyTitle}):**\n💬 **Lời nhắn:** ${customCallout}\n📋 **Link khảo sát:** ${boardLink}`;
                await sendCalloutToChannel(pingTargetChannel, header, unvotedIds);

                if (pingTargetChannel.id !== interaction.channelId) {
                    await interaction.followUp({
                        content: `✅ Đã gửi ping kèm lời nhắn tới **${unvotedIds.length}** thành viên chưa bấm khảo sát tại kênh <#${pingTargetChannel.id}>!`,
                        ephemeral: true
                    });
                }
            } else {
                const calloutId = `${Date.now()}`;
                pendingCallouts.set(calloutId, {
                    targetChannelId: pingTargetChannel.id,
                    targetChannelName: pingTargetChannel.name,
                    customMessage: customCallout,
                    boardLink: boardLink,
                    surveyTitle: surveyTitle,
                    unvotedIds: unvotedIds
                });
                // Tự dọn bộ nhớ nút bấm sau 15 phút
                setTimeout(() => pendingCallouts.delete(calloutId), 15 * 60 * 1000);

                const actionRows = buildPingActionRows(calloutId, unvotedIds.length, pingTargetChannel.name);
                await interaction.editReply({ embeds: [embed], components: actionRows });
            }

        } catch (err) {
            console.error(`Lỗi chi tiết tại /check-vote [${currentStep}]:`, err);
            const errorDetail = [
                `❌ **LỖI KHI CHẠY LỆNH \`/check-vote\`**`,
                `• **Bước bị lỗi:** \`${currentStep}\``,
                `• **Tên lỗi:** \`${err.name || 'Error'}\``,
                `• **Mã lỗi (Code):** \`${err.code || 'Không có'}\``,
                `• **Chi tiết:** \`\`\`${err.message || String(err)}\`\`\``
            ].join('\n');

            return interaction.editReply(errorDetail.slice(0, 1990));
        }
    }
});

// --- VÒNG LẶP KIỂM TRA MỖI 30 GIÂY ---

setInterval(async () => {
    const data = loadData();
    const now = Date.now();
    const vnNow = getNowVN();
    const currentHour = vnNow.getUTCHours();
    const currentMinute = vnNow.getUTCMinutes();
    const currentDayOfWeek = vnNow.getUTCDay();
    const todayStr = getTodayDateStringVN();

    let hasChanges = false;

    for (const scrim of data.scrims) {
        if (!scrim.notified && now >= scrim.remindTimestamp) {
            const guildConfig = data.guilds[scrim.guildId];
            if (guildConfig) {
                try {
                    const channel = await client.channels.fetch(guildConfig.channelId);
                    if (channel && channel.isTextBased()) {
                        const matchUnix = Math.floor(scrim.matchTimestamp / 1000);
                        const daysLabel = scrim.remindBeforeDays ?? 3;

                        const embed = new EmbedBuilder()
                            .setColor(0xE74C3C)
                            .setTitle(`📢 ĐẾN HẠN MỞ VOTE SCRIM (TRƯỚC ${daysLabel} NGÀY)`)
                            .setDescription(
                                `Các Leader mở vote điểm danh sớm để anh em chốt lịch nhé!\n` +
                                `━━━━━━━━━━━━━━━━━━━━━━\n` +
                                `🆚 **Đối thủ:** **${scrim.opponent}**\n` +
                                `⏰ **Giờ thi đấu:** <t:${matchUnix}:F> (<t:${matchUnix}:R>)\n` +
                                `📝 **Ghi chú:** *${scrim.note}*`
                            )
                            .setFooter({ text: `Mã Scrim: ${scrim.id}` })
                            .setTimestamp();

                        await channel.send({
                            content: `<@&${guildConfig.leaderRoleId}> Đến giờ mở vote điểm danh kèo scrim sắp tới rồi!`,
                            embeds: [embed]
                        });
                    }
                } catch (err) {
                    console.error(`Lỗi gửi nhắc Scrim ${scrim.id}:`, err);
                }
            }
            scrim.notified = true;
            hasChanges = true;
        }
    }

    const prevScrimLen = data.scrims.length;
    data.scrims = data.scrims.filter(s => s.matchTimestamp > (now - 86400000));
    if (data.scrims.length !== prevScrimLen) hasChanges = true;

    for (const rem of data.voteReminders) {
        if (rem.lastTriggeredDateVN === todayStr) continue;
        if (rem.hour !== currentHour || rem.minute !== currentMinute) continue;

        let shouldTriggerToday = false;

        if (rem.repeatType === 'daily') {
            shouldTriggerToday = true;
        } else if (rem.repeatType === 'weekdays') {
            if (Array.isArray(rem.weekdays) && rem.weekdays.includes(currentDayOfWeek)) {
                shouldTriggerToday = true;
            }
        } else if (rem.repeatType === 'interval') {
            const anchorMs = new Date(`${rem.anchorDateVN}T00:00:00+07:00`).getTime();
            const todayMs = new Date(`${todayStr}T00:00:00+07:00`).getTime();
            const diffDays = Math.round((todayMs - anchorMs) / 86400000);
            if (diffDays >= 0 && diffDays % (rem.intervalDays || 1) === 0) {
                shouldTriggerToday = true;
            }
        }

        if (shouldTriggerToday) {
            try {
                const channel = await client.channels.fetch(rem.channelId);
                if (channel && channel.isTextBased()) {
                    const embed = new EmbedBuilder()
                        .setColor(0xE67E22)
                        .setTitle('⚔️ NHẮC NHỞ BÁO DANH BANG CHIẾN')
                        .setDescription(rem.content)
                        .setFooter({ text: `Lịch nhắc tự động • ID: ${rem.id}` })
                        .setTimestamp();

                    await channel.send({
                        content: `<@&${rem.roleId}>`,
                        embeds: [embed]
                    });
                }
            } catch (err) {
                console.error(`Lỗi gửi nhắc vote ${rem.id}:`, err);
            }

            rem.lastTriggeredDateVN = todayStr;
            hasChanges = true;
        }
    }

    if (hasChanges) {
        saveData(data);
    }
}, 30 * 1000);

client.once('ready', () => {
    console.log(`✅ Bot đã online: ${client.user.tag}`);
});

client.login(process.env.TOKEN);
