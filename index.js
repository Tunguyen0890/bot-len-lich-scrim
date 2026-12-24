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
    ChannelType,
    AttachmentBuilder
} = require('discord.js');
const { generateProfileCardBuffer } = require('./profileCard');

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


// ============================================================================
// MODULE V3: GACHA GIÁM THƯỞNG THẠCH & PROFILE CARD THẺ NGƯỜI NGHẸO (GLOBAL)
// - Tách biệt dữ liệu tại ./data/gacha_data.json (không đụng chạm scrims.json)
// - 100% ảnh & GIF gốc chính thức (VNGGames / NetEase / Easebar / Bilibili / Douyu)
// - Icon Đá Thiên Thưởng thật từ file ./assets/da_thien_thuong.png
// - Tường Thụy SS = 3 Đá Thiên Thưởng | UR = 6–9 Đá Thiên Thưởng
// ============================================================================

const GACHA_DATA_FILE = path.join(DATA_DIR, 'gacha_data.json');
const TS_STONE_ICON_PATH = path.join(__dirname, 'assets', 'da_thien_thuong.png');

const PULL_COST_JADE = 180;
const HARD_PITY_TS = 180;
const SOFT_PITY_TS = 160;
const HARD_PITY_QS = 20;
const BASE_RATE_TS = 0.004; // 0.4%
const BASE_RATE_QS = 0.04;  // 4.0%

// GIF chính thức khi đang quay / khai mở Thần Thạch
const PULLING_GIFS = [
    'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif', // Bỉ Ngạn Hoa (NetEase)
    'https://file.magesbox.com/data/upload/shareins/20211102/6180a1cf9a502.gif',           // Lưu Quang Tố (Cáo 6 đuôi)
    'https://pic.kts.g.mi.com/cdc06877fadbbfe6a6ba5c5d35f002c35722302044931016675.gif',   // Chiếu Ngọc Đường (Kỳ lân trắng)
    'https://fs.img4399.com/bbs/202408/22/2024003332354/qKPSJrOs48.461x259.gif/7'         // Hiệu ứng Thiên Thưởng
];

const OFFICIAL_BANNER_IMG = 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/TinTuc/2025-09-210-cam-1-ty-trong-tay-ban-co-the-choi/naptien2.webp';
const OFFICIAL_BG_IMG = 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/News/b3.png';

// Danh mục Thiên Thưởng & Tường Thụy Global chính thức
const THIEN_THUONG_POOL = [
    // UR Tường Thụy (6–9 Đá Thiên Thưởng)
    {
        code: 'UR01', tier: 'UR', isMount: true, tsValue: 9, weight: 2,
        name: 'Tường Thụy – Linh Nghê Hàm Uy Dư (Xe kéo sư tử 9v)',
        img: 'https://nie.res.netease.com/r/pic/20201209/31d0c0e9-0bce-435a-b68d-9d2be15e3be4.png'
    },
    {
        code: 'UR02', tier: 'UR', isMount: true, tsValue: 6, weight: 4,
        name: 'Tường Thụy – Lưu Quang Tố (Cáo 6 đuôi)',
        img: 'https://r.res.easebar.com/pic/20251127/4b875454-868e-492a-831d-0d9d1256b73d.png',
        gif: 'https://file.magesbox.com/data/upload/shareins/20211102/6180a1cf9a502.gif'
    },
    {
        code: 'UR03', tier: 'UR', isMount: true, tsValue: 6, weight: 3,
        name: 'Tường Thụy – Linh Lộc Đào Yêu Giá (Xe kéo linh lộc đỏ 6v)',
        img: 'https://nie.res.netease.com/r/pic/20230725/42612eb9-fe69-422c-9415-71bd1cfbb9e6.png'
    },
    {
        code: 'UR04', tier: 'UR', isMount: true, tsValue: 6, weight: 3,
        name: 'Tường Thụy – Huyền Lộc Thủy Tinh Giá (Xe kéo linh lộc đen 6v)',
        img: 'https://nie.res.netease.com/r/pic/20201209/31d0c0e9-0bce-435a-b68d-9d2be15e3be4.png'
    },
    {
        code: 'UR05', tier: 'UR', isMount: true, tsValue: 6, weight: 3,
        name: 'Tường Thụy – Tiên Lộc Nghênh Hỉ Giá (Xe kéo linh lộc trắng 6v)',
        img: 'https://i1.hdslb.com/bfs/archive/8b3f2093f5f578ef9a020b02a1b41580148a675f.jpg@1280w_720h'
    },

    // SS Tường Thụy (3 Đá Thiên Thưởng)
    {
        code: 'SS03', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Ngân Hán Miểu (Cáo đuôi xanh)',
        img: 'https://r.res.easebar.com/pic/20251127/4b875454-868e-492a-831d-0d9d1256b73d.png'
    },
    {
        code: 'SS06', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Nguyệt Xuyên Linh (Cáo đen)',
        img: 'https://r.res.easebar.com/pic/20251127/4b875454-868e-492a-831d-0d9d1256b73d.png'
    },
    {
        code: 'SS07', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Dạ Trầm Mộng (Hươu đen)',
        img: 'https://nie.res.netease.com/r/pic/20201209/31d0c0e9-0bce-435a-b68d-9d2be15e3be4.png'
    },
    {
        code: 'SS11', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Bích Nguyệt Nghê (Sư tử băng)',
        img: 'https://pic.kts.g.mi.com/cdc06877fadbbfe6a6ba5c5d35f002c35722302044931016675.gif'
    },
    {
        code: 'SS15', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Chiếu Ngọc Đường (Kỳ lân trắng)',
        img: 'https://pic.kts.g.mi.com/cdc06877fadbbfe6a6ba5c5d35f002c35722302044931016675.gif',
        gif: 'https://pic.kts.g.mi.com/cdc06877fadbbfe6a6ba5c5d35f002c35722302044931016675.gif'
    },
    {
        code: 'SS16', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Xe U Liêm Lạc Mộng (Xe kiệu đen)',
        img: 'https://media.9game.cn/gamebase/ieu-gdc-pre-process/images/20231120/1/17/bc409b58ebd9aa6a030f4762c186977e.jpg'
    },
    {
        code: 'SS21', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Bôn Lôi Động (Sói xanh)',
        img: 'https://sta-op.douyucdn.cn/douyu-vrp-admin/2023/09/27/67f74ea2eee22ead12c6dff65eca9b56.png'
    },
    {
        code: 'SS22', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Miên Lí Túc Nguyệt Đình (Bể cá)',
        img: 'https://i1.hdslb.com/bfs/archive/b7398710d6afe8da9df0e83ac932c97a88917e98.jpg@1200w_630h'
    },
    {
        code: 'SS24', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Quyển Hồng Trần (Cánh bướm đỏ)',
        img: 'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif',
        gif: 'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif'
    },

    // Tường Thụy & Thiên Thưởng bổ sung từ video 1.3.2
    {
        code: 'SS25', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Bỉ Ngạn Phương Hoa',
        img: 'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif',
        gif: 'https://nie.res.netease.com/r/pic/20240726/5b315775-5b57-47f4-97fa-1c35e46c68ca.gif'
    },
    {
        code: 'SS26', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Phạm Tinh Thực Hoa',
        img: 'https://sta-op.douyucdn.cn/douyu-vrp-admin/2023/09/27/67f74ea2eee22ead12c6dff65eca9b56.png'
    },
    {
        code: 'SS27', tier: 'SS', isMount: true, tsValue: 3, weight: 10,
        name: 'Tường Thụy – Nam Sơn Tuyết (Bạch Lộc)',
        img: 'https://i1.hdslb.com/bfs/archive/8b3f2093f5f578ef9a020b02a1b41580148a675f.jpg@1280w_720h'
    },

    // Đá Thiên Thưởng (1v)
    {
        code: 'TS01', tier: 'TS', isMount: false, tsValue: 1, weight: 45,
        name: 'Đá Thiên Thưởng (1 viên)',
        img: OFFICIAL_BANNER_IMG,
        isStoneIcon: true
    },

    // Ngoại trang Thiên Thưởng quý hiếm
    {
        code: 'TS02', tier: 'TS', isMount: false, tsValue: 1, weight: 12,
        name: 'Kiểu Tóc Thiên Thưởng: Trường Lạc',
        img: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/News2/2026-11/623-ngoai-trang-ung-long-chuoc-kim/ngoai-trang-0611-14.jpg'
    },
    {
        code: 'TS03', tier: 'TS', isMount: false, tsValue: 1, weight: 10,
        name: 'Ngoại Trang Thiên Thưởng: Hộp Quà Trướng Kính Thiên Bức',
        img: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/NgoaiTrang/2026-02-353-he-lo-danh-sach-ngoai-trang-ra-mat/4.webp'
    },
    {
        code: 'TS04', tier: 'TS', isMount: false, tsValue: 1, weight: 10,
        name: 'Kiểu Tóc Thiên Thưởng: Thủy Mộ Tư',
        img: 'https://fs.img4399.com/bbs/202408/22/2024003332354/qKPSJrOs48.461x259.gif/7'
    },
    {
        code: 'TS05', tier: 'TS', isMount: false, tsValue: 1, weight: 10,
        name: 'Kiểu Tóc Thiên Thưởng: Thiên Quân',
        img: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/News2/2026-11/623-ngoai-trang-ung-long-chuoc-kim/ngoai-trang-0611-15.jpg'
    }
];

const KY_THUONG_POOL = [
    { name: 'Phụ Kiện: Đuôi Hầu', img: 'https://fs.img4399.com/bbs/202504/25/2025003612385/Q7C6qJt8Ol.500x281.gif/7' },
    { name: 'Bút Hỷ Ngân Hà', img: OFFICIAL_BG_IMG },
    { name: 'Quỳnh Hoa Thanh Hồ', img: OFFICIAL_BANNER_IMG },
    { name: 'Mảnh Kỳ Thưởng x5', img: OFFICIAL_BANNER_IMG },
    { name: 'Ngọc Bích Liên Châu', img: OFFICIAL_BG_IMG },
    { name: 'Thời Trang Kỳ Thưởng (Tự Chọn)', img: 'https://cdn-mainsite-aka.vnggames.com/upload/nghichthuyhan/source/NgoaiTrang/2026-02-353-he-lo-danh-sach-ngoai-trang-ra-mat/4.webp' }
];

const PHAM_THUONG_POOL = [
    'Đá Cấp 1 (Khóa)',
    'Ngân Phiếu x2.000',
    'Tinh Hoa Thiên Công x3',
    'Nội Công Tàn Quyển x2',
    'Lệnh Bài Tầm Hiệp',
    'Túi Quà Hảo Cảm Giang Hồ',
    'Mảnh Sách Kỹ Năng x5',
    'Đan Tu Vi x10'
];

function loadGachaData() {
    if (!fs.existsSync(GACHA_DATA_FILE)) {
        fs.writeFileSync(GACHA_DATA_FILE, JSON.stringify({ users: {} }, null, 2));
        return { users: {} };
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(GACHA_DATA_FILE, 'utf8'));
        if (!parsed.users) parsed.users = {};
        return parsed;
    } catch {
        return { users: {} };
    }
}

function saveGachaData(data) {
    fs.writeFileSync(GACHA_DATA_FILE, JSON.stringify(data, null, 2));
}

function getGachaUser(data, userId) {
    if (!data.users[userId]) {
        data.users[userId] = {
            vanNgoc: 36000,
            nganPhieu: 15000,
            totalJadeUsed: 0,
            giftableStones: 0,
            chiselUnbound: 0,
            chiselBound: 5,
            tsStones: 0,
            qsStones: 0,
            xp: 0,
            level: 1,
            fame: 0,
            affection: {},
            ownedMounts: {},
            ownedRare: {},
            inventory: {},
            pity: { unbound: { ts: 0, qs: 0 }, bound: { ts: 0, qs: 0 } },
            buff: { rateBonus: 0, pullsLeft: 0 },
            totalPulls: 0,
            tsCount: 0,
            qsCount: 0,
            lastDaily: null
        };
    }
    const u = data.users[userId];
    if (typeof u.vanNgoc !== 'number') u.vanNgoc = 0;
    if (typeof u.nganPhieu !== 'number') u.nganPhieu = 0;
    if (typeof u.totalJadeUsed !== 'number') u.totalJadeUsed = 0;
    if (typeof u.giftableStones !== 'number') u.giftableStones = 0;
    if (typeof u.chiselUnbound !== 'number') u.chiselUnbound = 0;
    if (typeof u.chiselBound !== 'number') u.chiselBound = 0;
    if (typeof u.tsStones !== 'number') u.tsStones = 0;
    if (typeof u.qsStones !== 'number') u.qsStones = 0;
    if (typeof u.xp !== 'number') u.xp = 0;
    if (typeof u.level !== 'number') u.level = 1;
    if (typeof u.fame !== 'number') u.fame = 0;
    if (!u.affection) u.affection = {};
    if (!u.ownedMounts) u.ownedMounts = {};
    if (!u.ownedRare) u.ownedRare = {};
    if (!u.inventory) u.inventory = {};
    if (!u.pity) u.pity = { unbound: { ts: 0, qs: 0 }, bound: { ts: 0, qs: 0 } };
    if (!u.pity.unbound) u.pity.unbound = { ts: 0, qs: 0 };
    if (!u.pity.bound) u.pity.bound = { ts: 0, qs: 0 };
    if (!u.buff) u.buff = { rateBonus: 0, pullsLeft: 0 };
    if (typeof u.totalPulls !== 'number') u.totalPulls = 0;
    if (typeof u.tsCount !== 'number') u.tsCount = 0;
    if (typeof u.qsCount !== 'number') u.qsCount = 0;
    return u;
}

function getNextLevelXp(level) {
    return 10000 + (level - 1) * 4500;
}

function addXp(user, amount) {
    user.xp += amount;
    let totalXp = amount;
    let needed = getNextLevelXp(user.level);
    while (user.xp >= needed) {
        user.xp -= needed;
        user.level += 1;
        needed = getNextLevelXp(user.level);
    }
    user.totalXp = (user.totalXp || 0) + totalXp;
}

function isGachaAdmin(interaction) {
    const envIds = (process.env.ADMIN_IDS || '')
        .split(',')
        .map(s => s.trim())
        .filter(Boolean);
    if (envIds.includes(interaction.user.id)) return true;
    if (interaction.guild && interaction.guild.ownerId === interaction.user.id) return true;
    if (interaction.memberPermissions) {
        if (interaction.memberPermissions.has(PermissionFlagsBits.Administrator)) return true;
        if (interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild)) return true;
    }
    return false;
}

function weightedPick(pool) {
    const total = pool.reduce((sum, item) => sum + (item.weight || 1), 0);
    let r = Math.random() * total;
    for (const item of pool) {
        r -= (item.weight || 1);
        if (r <= 0) return item;
    }
    return pool[pool.length - 1];
}

function formatVN(n) {
    return Number(n || 0).toLocaleString('vi-VN');
}

function rollOne(user, poolType) {
    const pity = user.pity[poolType];
    pity.ts += 1;
    pity.qs += 1;
    user.totalPulls += 1;

    let tsRate = BASE_RATE_TS;
    if (pity.ts >= SOFT_PITY_TS) {
        tsRate += (pity.ts - SOFT_PITY_TS + 1) * 0.04;
    }
    if (user.buff && user.buff.pullsLeft > 0) {
        tsRate = Math.min(1, tsRate + (user.buff.rateBonus || 0));
        user.buff.pullsLeft -= 1;
        if (user.buff.pullsLeft <= 0) {
            user.buff.rateBonus = 0;
        }
    }

    const rand = Math.random();
    if (pity.ts >= HARD_PITY_TS || rand < tsRate) {
        pity.ts = 0;
        pity.qs = 0;
        user.tsCount += 1;

        const prize = weightedPick(THIEN_THUONG_POOL);
        const stoneAdd = prize.tsValue || 1;
        user.tsStones += stoneAdd;
        if (poolType === 'unbound') {
            user.giftableStones += (prize.tier === 'UR' ? 2 : 1);
        }
        user.fame += prize.tier === 'UR' ? 300 : prize.isMount ? 120 : 40;
        addXp(user, prize.tier === 'UR' ? 600 : 250);

        if (prize.isMount) {
            if (!user.ownedMounts[prize.code]) {
                user.ownedMounts[prize.code] = {
                    code: prize.code,
                    tier: prize.tier,
                    name: prize.name,
                    count: 0,
                    tsValue: prize.tsValue
                };
            }
            user.ownedMounts[prize.code].count += 1;
        } else {
            user.ownedRare[prize.name] = (user.ownedRare[prize.name] || 0) + 1;
        }

        return { grade: 'TS', prize };
    }

    if (pity.qs >= HARD_PITY_QS || rand < tsRate + BASE_RATE_QS) {
        pity.qs = 0;
        user.qsCount += 1;
        user.qsStones += 1;
        user.fame += 15;
        addXp(user, 80);

        const prize = KY_THUONG_POOL[Math.floor(Math.random() * KY_THUONG_POOL.length)];
        user.inventory[prize.name] = (user.inventory[prize.name] || 0) + 1;
        return { grade: 'QS', prize };
    }

    addXp(user, 25);
    const trash = PHAM_THUONG_POOL[Math.floor(Math.random() * PHAM_THUONG_POOL.length)];
    if (trash.includes('Ngân Phiếu')) {
        user.nganPhieu += 2000;
    } else {
        user.inventory[trash] = (user.inventory[trash] || 0) + 1;
    }
    return { grade: 'PT', prize: { name: trash } };
}

const gachaCommands = [
    new SlashCommandBuilder()
        .setName('profile')
        .setDescription('Xem Thẻ Người Nghẹo (Profile Card PNG) và Tường Thụy sở hữu')
        .addUserOption(o => o.setName('nguoi').setDescription('Người muốn xem (bỏ trống = chính bạn)').setRequired(false)),

    new SlashCommandBuilder()
        .setName('tangda')
        .setDescription('Tặng Đá Thiên Thưởng (có thể tặng) cho người khác để tăng Hảo Cảm')
        .addUserOption(o => o.setName('nguoi').setDescription('Người nhận đá').setRequired(true))
        .addIntegerOption(o => o.setName('soluong').setDescription('Số viên đá muốn tặng').setMinValue(1).setMaxValue(999).setRequired(true)),

    new SlashCommandBuilder()
        .setName('quay')
        .setDescription('Đục Giám Thưởng Thạch Nghịch Thủy Hàn (180 Văn Ngọc / lượt)')
        .addIntegerOption(o =>
            o.setName('soluong')
                .setDescription('Số lượt quay')
                .addChoices({ name: '1 lượt', value: 1 }, { name: '10 lượt', value: 10 })
                .setRequired(false))
        .addStringOption(o =>
            o.setName('loai')
                .setDescription('Loại Thần Thạch')
                .addChoices(
                    { name: '💎 Đục Thường (Unbound - Có thể tặng đá)', value: 'unbound' },
                    { name: '🔒 Đục Khóa (Bound)', value: 'bound' }
                )
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('diemdanh')
        .setDescription('Điểm danh nhận Văn Ngọc, Ngân Phiếu và Giám Thạch hàng ngày'),

    new SlashCommandBuilder()
        .setName('tuido')
        .setDescription('Xem túi đồ, bảo hiểm (pity) và tài nguyên gacha')
        .addUserOption(o => o.setName('nguoi').setDescription('Người muốn xem').setRequired(false)),

    new SlashCommandBuilder()
        .setName('bxh')
        .setDescription('Bảng xếp hạng đại gia Giám Thưởng Thạch & Tường Thụy'),

    new SlashCommandBuilder()
        .setName('pool')
        .setDescription('Xem danh sách Thiên Thưởng, Tường Thụy Global & quy đổi Đá'),

    new SlashCommandBuilder()
        .setName('buff_vanngoc')
        .setDescription('[Admin] Cộng Văn Ngọc hoặc Ngân Phiếu cho thành viên')
        .addUserOption(o => o.setName('nguoi').setDescription('Thành viên nhận').setRequired(true))
        .addIntegerOption(o => o.setName('soluong').setDescription('Số lượng').setRequired(true))
        .addStringOption(o =>
            o.setName('loai')
                .setDescription('Loại tiền tệ (mặc định: Văn Ngọc)')
                .addChoices({ name: 'Văn Ngọc', value: 'vanNgoc' }, { name: 'Ngân Phiếu', value: 'nganPhieu' })
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('buff_da')
        .setDescription('[Admin] Buff Giám Thạch hoặc Đá Thiên Thưởng cho thành viên')
        .addUserOption(o => o.setName('nguoi').setDescription('Thành viên nhận').setRequired(true))
        .addIntegerOption(o => o.setName('soluong').setDescription('Số lượng').setMinValue(1).setRequired(true))
        .addStringOption(o =>
            o.setName('loai')
                .setDescription('Loại đá')
                .addChoices(
                    { name: 'Giám Thạch Thường', value: 'chiselUnbound' },
                    { name: 'Giám Thạch Khóa', value: 'chiselBound' },
                    { name: 'Đá Thiên Thưởng (tổng)', value: 'tsStones' },
                    { name: 'Đá Thiên Thưởng (có thể tặng)', value: 'giftableStones' }
                )
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('buff_rate')
        .setDescription('[Admin] Tăng tỉ lệ nổ Thiên Thưởng trong N lượt')
        .addUserOption(o => o.setName('nguoi').setDescription('Thành viên nhận buff').setRequired(true))
        .addNumberOption(o => o.setName('ti_le').setDescription('Phần trăm cộng thêm (VD: 20 = +20%)').setMinValue(0).setMaxValue(100).setRequired(true))
        .addIntegerOption(o => o.setName('luot').setDescription('Số lượt áp dụng').setMinValue(1).setMaxValue(1000).setRequired(true)),

    new SlashCommandBuilder()
        .setName('buff_reset')
        .setDescription('[Admin] Xóa buff tỉ lệ hiện tại của thành viên')
        .addUserOption(o => o.setName('nguoi').setDescription('Thành viên').setRequired(true))
];

const GACHA_CMD_NAMES = new Set(gachaCommands.map(c => c.name));

async function handleGachaInteraction(interaction) {
    const cmd = interaction.commandName;
    const gData = loadGachaData();

    // /profile
    if (cmd === 'profile') {
        await interaction.deferReply();
        const targetUser = interaction.options.getUser('nguoi') || interaction.user;
        const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
        const displayName = member?.displayName || targetUser.globalName || targetUser.username;
        const avatarUrl = targetUser.displayAvatarURL({ extension: 'png', size: 256 });
        const u = getGachaUser(gData, targetUser.id);
        saveGachaData(gData);

        const nextXp = getNextLevelXp(u.level);
        const topAffection = Object.values(u.affection || {})
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
        const ownedMounts = Object.values(u.ownedMounts || {}).sort((a, b) => {
            if (a.tier !== b.tier) return a.tier === 'UR' ? -1 : 1;
            return a.code.localeCompare(b.code);
        });

        const cardBuf = await generateProfileCardBuffer({
            displayName,
            avatarUrl,
            level: u.level,
            xp: u.xp,
            nextXp,
            totalXp: u.totalXp || u.xp,
            fame: u.fame,
            vanNgoc: u.vanNgoc,
            nganPhieu: u.nganPhieu,
            tsStones: u.tsStones,
            totalJadeUsed: u.totalJadeUsed,
            giftableStones: u.giftableStones,
            totalPulls: u.totalPulls,
            topAffection,
            ownedMounts
        });

        if (cardBuf) {
            const attachment = new AttachmentBuilder(cardBuf, { name: 'profile_card.png' });
            return interaction.editReply({ files: [attachment] });
        }

        // Fallback Embed nếu server chưa cài @napi-rs/canvas
        const mountLines = ownedMounts.length
            ? ownedMounts.slice(0, 12).map(m => '• **[' + m.code + ']** ' + m.name + ' × **' + m.count + '**').join('\n')
            : '*Chưa sở hữu Tường Thụy nào — hãy dùng `/quay`!*';
        const files = [];
        const embed = new EmbedBuilder()
            .setColor(0x20C997)
            .setTitle('🪪 THẺ NGƯỜI NGHẸO — ' + displayName + ' (LV. ' + u.level + ')')
            .addFields(
                { name: '💠 Ngọc Hiện Có', value: formatVN(u.vanNgoc), inline: true },
                { name: '💵 Ngân Phiếu', value: formatVN(u.nganPhieu), inline: true },
                { name: '❇️ Đá Thiên Thưởng', value: formatVN(u.tsStones), inline: true },
                { name: '🔥 Ngọc Đã Dùng', value: formatVN(u.totalJadeUsed), inline: true },
                { name: '🎁 Đá Có Thể Tặng', value: formatVN(u.giftableStones), inline: true },
                { name: '🎲 Tổng Pull', value: formatVN(u.totalPulls), inline: true },
                { name: '🐉 Tường Thụy Sở Hữu (SS=3đ | UR=6–9đ)', value: mountLines }
            )
            .setFooter({ text: 'Mẹo: Cài @napi-rs/canvas (npm install) để hiển thị Thẻ PNG cực đẹp!' });

        if (fs.existsSync(TS_STONE_ICON_PATH)) {
            files.push(new AttachmentBuilder(TS_STONE_ICON_PATH, { name: 'da_thien_thuong.png' }));
            embed.setThumbnail('attachment://da_thien_thuong.png');
        }
        return interaction.editReply({ embeds: [embed], files });
    }

    // /tangda
    if (cmd === 'tangda') {
        const target = interaction.options.getUser('nguoi');
        const amount = interaction.options.getInteger('soluong');
        if (target.id === interaction.user.id || target.bot) {
            return interaction.reply({ content: '❌ Không thể tự tặng đá cho bản thân hoặc bot!', ephemeral: true });
        }
        const sender = getGachaUser(gData, interaction.user.id);
        const receiver = getGachaUser(gData, target.id);
        if (sender.giftableStones < amount) {
            return interaction.reply({
                content: '❌ Bạn chỉ còn **' + formatVN(sender.giftableStones) + '** Đá Có Thể Tặng (quay Đục Thường để nhận thêm)!',
                ephemeral: true
            });
        }
        sender.giftableStones -= amount;
        receiver.tsStones += amount;
        const affGain = amount * 3330;
        const sName = interaction.member?.displayName || interaction.user.username;
        const rName = target.globalName || target.username;

        sender.affection[target.id] = {
            name: rName,
            score: (sender.affection[target.id]?.score || 0) + affGain
        };
        receiver.affection[interaction.user.id] = {
            name: sName,
            score: (receiver.affection[interaction.user.id]?.score || 0) + affGain
        };
        saveGachaData(gData);

        const embed = new EmbedBuilder()
            .setColor(0xF783AC)
            .setTitle('🎁 TẶNG ĐÁ THIÊN THƯỞNG THÀNH CÔNG')
            .setDescription(
                '<@' + interaction.user.id + '> đã tặng **' + formatVN(amount) + '** Đá Thiên Thưởng cho <@' + target.id + '>!\n' +
                '💗 **Hảo cảm tăng:** `+' + formatVN(affGain) + '`\n' +
                '❇️ **Đá có thể tặng còn lại:** `' + formatVN(sender.giftableStones) + '`'
            )
            .setTimestamp();
        const files = [];
        if (fs.existsSync(TS_STONE_ICON_PATH)) {
            files.push(new AttachmentBuilder(TS_STONE_ICON_PATH, { name: 'da_thien_thuong.png' }));
            embed.setThumbnail('attachment://da_thien_thuong.png');
        }
        return interaction.reply({ embeds: [embed], files });
    }

    // /quay
    if (cmd === 'quay') {
        const count = interaction.options.getInteger('soluong') || 1;
        const poolType = interaction.options.getString('loai') || 'unbound';
        const user = getGachaUser(gData, interaction.user.id);

        const chiselKey = poolType === 'unbound' ? 'chiselUnbound' : 'chiselBound';
        const useChisel = Math.min(count, user[chiselKey]);
        const needPullsWithJade = count - useChisel;
        const jadeCost = needPullsWithJade * PULL_COST_JADE;

        if (user.vanNgoc < jadeCost) {
            return interaction.reply({
                content: '❌ Không đủ Văn Ngọc! Cần **' + formatVN(jadeCost) + '** Văn Ngọc (bạn đang có **' + formatVN(user.vanNgoc) + '**). Dùng `/diemdanh` hoặc nhờ Admin `/buff_vanngoc`.',
                ephemeral: true
            });
        }

        await interaction.deferReply();

        // Bước 1: Hiển thị GIF quay đá như trong game
        const pullGif = PULLING_GIFS[Math.floor(Math.random() * PULLING_GIFS.length)];
        const animEmbed = new EmbedBuilder()
            .setColor(0x38D9A9)
            .setTitle('✨ ĐANG KHAI MỞ GIÁM THƯỞNG THẠCH (' + count + ' lượt)...')
            .setDescription('Loại: **' + (poolType === 'unbound' ? '💎 Đục Thường' : '🔒 Đục Khóa') + '** • Xin chờ một nhịp linh khí hội tụ!')
            .setImage(pullGif);
        await interaction.editReply({ embeds: [animEmbed] });

        await new Promise(res => setTimeout(res, 2200));

        // Bước 2: Trừ tài nguyên & roll
        user[chiselKey] -= useChisel;
        user.vanNgoc -= jadeCost;
        user.totalJadeUsed += jadeCost;

        const results = [];
        for (let i = 0; i < count; i++) {
            results.push(rollOne(user, poolType));
        }
        saveGachaData(gData);

        const bestTS = results.filter(r => r.grade === 'TS').sort((a, b) => (b.prize.tsValue || 1) - (a.prize.tsValue || 1))[0];
        const bestQS = results.find(r => r.grade === 'QS');

        const lines = results.map((r, i) => {
            if (r.grade === 'TS') {
                const tag = r.prize.tier === 'UR' ? '👑 **[UR]**' : r.prize.isMount ? '🐉 **[TƯỜNG THỤY]**' : '🌟 **[THIÊN THƯỞNG]**';
                const stoneInfo = r.prize.tsValue > 1 ? ' *(=' + r.prize.tsValue + ' đá)*' : '';
                return (i + 1) + '. ' + tag + ' **' + r.prize.name + '**' + stoneInfo;
            }
            if (r.grade === 'QS') {
                return (i + 1) + '. 🟣 **[Kỳ Thưởng]** ' + r.prize.name;
            }
            return (i + 1) + '. ⚪ ' + r.prize.name;
        });

        const pityNow = user.pity[poolType];
        const resEmbed = new EmbedBuilder()
            .setColor(bestTS ? (bestTS.prize.tier === 'UR' ? 0xC084FC : 0xF4C95D) : bestQS ? 0x9B59B6 : 0x3498DB)
            .setTitle(
                bestTS
                    ? (bestTS.prize.tier === 'UR' ? '👑 XUẤT HIỆN TƯỜNG THỤY UR!' : '🌟 NỔ THIÊN THƯỞNG!')
                    : bestQS
                        ? '🟣 TRÚNG KỲ THƯỞNG!'
                        : '💎 KẾT QUẢ GIÁM THƯỞNG THẠCH (' + count + ' lượt)'
            )
            .setDescription(lines.join('\n'))
            .addFields(
                { name: '💠 Văn Ngọc còn', value: formatVN(user.vanNgoc), inline: true },
                { name: '❇️ Đá Thiên Thưởng', value: formatVN(user.tsStones), inline: true },
                { name: '🛡️ Bảo Hiểm (' + (poolType === 'unbound' ? 'Thường' : 'Khóa') + ')', value: 'TS: `' + pityNow.ts + '/' + HARD_PITY_TS + '` | QS: `' + pityNow.qs + '/' + HARD_PITY_QS + '`', inline: false }
            )
            .setFooter({ text: 'Dùng /profile để xem Thẻ Người Nghẹo PNG!' })
            .setTimestamp();

        const files = [];
        if (bestTS) {
            if (bestTS.prize.gif || bestTS.prize.img) {
                resEmbed.setImage(bestTS.prize.gif || bestTS.prize.img);
            }
            if (bestTS.prize.isStoneIcon && fs.existsSync(TS_STONE_ICON_PATH)) {
                files.push(new AttachmentBuilder(TS_STONE_ICON_PATH, { name: 'da_thien_thuong.png' }));
                resEmbed.setThumbnail('attachment://da_thien_thuong.png');
            }
        } else if (bestQS && bestQS.prize.img) {
            resEmbed.setImage(bestQS.prize.img);
        } else {
            resEmbed.setThumbnail(OFFICIAL_BANNER_IMG);
        }

        return interaction.editReply({ embeds: [resEmbed], files });
    }

    // /diemdanh
    if (cmd === 'diemdanh') {
        const user = getGachaUser(gData, interaction.user.id);
        const today = getTodayDateStringVN();
        if (user.lastDaily === today) {
            return interaction.reply({ content: '⏰ Hôm nay bạn đã điểm danh rồi! Quay lại vào ngày mai nhé.', ephemeral: true });
        }
        user.lastDaily = today;
        user.vanNgoc += 3600;
        user.nganPhieu += 5000;
        user.chiselBound += 2;
        addXp(user, 300);
        saveGachaData(gData);

        const embed = new EmbedBuilder()
            .setColor(0x2ECC71)
            .setTitle('✅ ĐIỂM DANH THÀNH CÔNG')
            .setDescription(
                '• **+3.600** Văn Ngọc\n' +
                '• **+5.000** Ngân Phiếu\n' +
                '• **+2** Giám Thạch Khóa\n' +
                '• **+300** XP\n\n' +
                '💠 Tổng Văn Ngọc hiện có: **' + formatVN(user.vanNgoc) + '**'
            )
            .setThumbnail(OFFICIAL_BANNER_IMG);
        return interaction.reply({ embeds: [embed] });
    }

    // /tuido
    if (cmd === 'tuido') {
        const target = interaction.options.getUser('nguoi') || interaction.user;
        const u = getGachaUser(gData, target.id);
        saveGachaData(gData);

        const rareText = Object.entries(u.ownedRare || {}).map(([k, v]) => '• ' + k + ' ×' + v).join('\n') || '*Chưa có*';
        const mountText = Object.values(u.ownedMounts || {})
            .sort((a, b) => (a.tier === b.tier ? a.code.localeCompare(b.code) : a.tier === 'UR' ? -1 : 1))
            .map(m => '• **[' + m.code + ']** ' + m.name + ' ×' + m.count)
            .join('\n') || '*Chưa có*';

        const buffText = u.buff && u.buff.pullsLeft > 0
            ? '+**' + Math.round((u.buff.rateBonus || 0) * 100) + '%** (' + u.buff.pullsLeft + ' lượt còn lại)'
            : 'Không có';

        const embed = new EmbedBuilder()
            .setColor(0x3B5BDB)
            .setTitle('🎒 TÚI ĐỒ GIÁM THƯỞNG — ' + (target.globalName || target.username))
            .addFields(
                { name: '💠 Văn Ngọc', value: formatVN(u.vanNgoc), inline: true },
                { name: '💵 Ngân Phiếu', value: formatVN(u.nganPhieu), inline: true },
                { name: '❇️ Đá Thiên Thưởng', value: formatVN(u.tsStones), inline: true },
                { name: '💎 Giám Thạch (Thường / Khóa)', value: u.chiselUnbound + ' / ' + u.chiselBound, inline: true },
                { name: '🎁 Đá Có Thể Tặng', value: formatVN(u.giftableStones), inline: true },
                { name: '🍀 Buff Tỉ Lệ', value: buffText, inline: true },
                { name: '🛡️ Bảo Hiểm Đục Thường', value: 'TS: ' + u.pity.unbound.ts + '/' + HARD_PITY_TS + ' • QS: ' + u.pity.unbound.qs + '/' + HARD_PITY_QS, inline: true },
                { name: '🔒 Bảo Hiểm Đục Khóa', value: 'TS: ' + u.pity.bound.ts + '/' + HARD_PITY_TS + ' • QS: ' + u.pity.bound.qs + '/' + HARD_PITY_QS, inline: true },
                { name: '🐉 Tường Thụy Sở Hữu', value: mountText.slice(0, 1020) },
                { name: '🌟 Thiên Thưởng Khác', value: rareText.slice(0, 1020) }
            )
            .setFooter({ text: 'Tổng lượt quay: ' + formatVN(u.totalPulls) + ' • Nổ TS: ' + u.tsCount + ' lần' });

        const files = [];
        if (fs.existsSync(TS_STONE_ICON_PATH)) {
            files.push(new AttachmentBuilder(TS_STONE_ICON_PATH, { name: 'da_thien_thuong.png' }));
            embed.setThumbnail('attachment://da_thien_thuong.png');
        }
        return interaction.reply({ embeds: [embed], files });
    }

    // /bxh
    if (cmd === 'bxh') {
        const entries = Object.entries(gData.users)
            .map(([id, u]) => ({
                id,
                tsStones: u.tsStones || 0,
                totalPulls: u.totalPulls || 0,
                mounts: Object.values(u.ownedMounts || {}).reduce((s, m) => s + (m.count || 0), 0)
            }))
            .sort((a, b) => b.tsStones - a.tsStones || b.totalPulls - a.totalPulls)
            .slice(0, 10);

        if (entries.length === 0) {
            return interaction.reply('📭 Chưa có ai quay Giám Thưởng Thạch!');
        }
        const medals = ['🥇', '🥈', '🥉'];
        const lines = entries.map((e, i) =>
            (medals[i] || '**' + (i + 1) + '.**') + ' <@' + e.id + '> — ❇️ **' + formatVN(e.tsStones) + '** đá • 🐉 ' + e.mounts + ' thú • 🎲 ' + formatVN(e.totalPulls) + ' lượt'
        );
        const embed = new EmbedBuilder()
            .setColor(0xF4C95D)
            .setTitle('🏆 BẢNG XẾP HẠNG GIÁM THƯỞNG THẠCH')
            .setDescription(lines.join('\n'))
            .setTimestamp();
        return interaction.reply({ embeds: [embed] });
    }

    // /pool
    if (cmd === 'pool') {
        const urList = THIEN_THUONG_POOL.filter(x => x.tier === 'UR').map(x => '• **[' + x.code + ']** ' + x.name + ' (`' + x.tsValue + ' đá`)').join('\n');
        const ssList = THIEN_THUONG_POOL.filter(x => x.tier === 'SS').map(x => '• **[' + x.code + ']** ' + x.name + ' (`' + x.tsValue + ' đá`)').join('\n');
        const tsList = THIEN_THUONG_POOL.filter(x => x.tier === 'TS').map(x => '• **' + x.name + '** (`' + x.tsValue + ' đá`)').join('\n');

        const embed = new EmbedBuilder()
            .setColor(0x20C997)
            .setTitle('📖 DANH SÁCH TƯỜNG THỤY & THIÊN THƯỞNG GLOBAL')
            .setDescription('• Chi phí: **180 Văn Ngọc / lượt** (Đục Thường & Khóa tính bảo hiểm riêng)\n• Tỉ lệ gốc: **Thiên Thưởng 0.4%** (Soft 160, Hard 180) • **Kỳ Thưởng 4.0%** (Hard 20)')
            .addFields(
                { name: '👑 UR Tường Thụy (6–9 Đá)', value: urList },
                { name: '🐉 SS Tường Thụy (3 Đá)', value: ssList },
                { name: '❇️ Đá & Ngoại Trang Thiên Thưởng (1 Đá)', value: tsList }
            )
            .setImage(OFFICIAL_BANNER_IMG);
        return interaction.reply({ embeds: [embed] });
    }

    // --- ADMIN COMMANDS ---
    if (['buff_vanngoc', 'buff_da', 'buff_rate', 'buff_reset'].includes(cmd)) {
        if (!isGachaAdmin(interaction)) {
            return interaction.reply({
                content: '⛔ Chỉ Admin (Owner server, quyền Administrator / Manage Server, hoặc ID trong `ADMIN_IDS`) mới dùng được lệnh này!',
                ephemeral: true
            });
        }

        const target = interaction.options.getUser('nguoi');
        const u = getGachaUser(gData, target.id);

        if (cmd === 'buff_vanngoc') {
            const amount = interaction.options.getInteger('soluong');
            const field = interaction.options.getString('loai') || 'vanNgoc';
            u[field] = Math.max(0, (u[field] || 0) + amount);
            saveGachaData(gData);
            const label = field === 'nganPhieu' ? 'Ngân Phiếu' : 'Văn Ngọc';
            return interaction.reply('✅ Đã cộng **' + formatVN(amount) + '** ' + label + ' cho <@' + target.id + '> (Hiện có: **' + formatVN(u[field]) + '**).');
        }

        if (cmd === 'buff_da') {
            const amount = interaction.options.getInteger('soluong');
            const type = interaction.options.getString('loai') || 'tsStones';
            u[type] = (u[type] || 0) + amount;
            saveGachaData(gData);
            const names = {
                chiselUnbound: 'Giám Thạch Thường',
                chiselBound: 'Giám Thạch Khóa',
                tsStones: 'Đá Thiên Thưởng',
                giftableStones: 'Đá Thiên Thưởng (có thể tặng)'
            };
            return interaction.reply('✅ Đã buff **+' + formatVN(amount) + '** ' + names[type] + ' cho <@' + target.id + '> (Hiện có: **' + formatVN(u[type]) + '**).');
        }

        if (cmd === 'buff_rate') {
            const pct = interaction.options.getNumber('ti_le');
            const pulls = interaction.options.getInteger('luot');
            u.buff = { rateBonus: pct / 100, pullsLeft: pulls };
            saveGachaData(gData);
            return interaction.reply('🍀 Đã buff **+' + pct + '%** tỉ lệ Thiên Thưởng cho <@' + target.id + '> trong **' + pulls + '** lượt quay!');
        }

        if (cmd === 'buff_reset') {
            u.buff = { rateBonus: 0, pullsLeft: 0 };
            saveGachaData(gData);
            return interaction.reply('🔄 Đã xóa buff tỉ lệ của <@' + target.id + '>.');
        }
    }
}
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

    const data = loadData();
    const guildId = interaction.guildId;

    if (!guildId) {
        return interaction.reply({ content: 'Lệnh này chỉ dùng được trong server!', ephemeral: true });
    }

    // Tích hợp Mini Game Gacha Giám Thưởng Thạch & Profile Card V3
    if (GACHA_CMD_NAMES.has(interaction.commandName)) {
        return handleGachaInteraction(interaction);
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
