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
// MODULE TRA CỨU ID & ẢNH TRANG CÁ NHÂN - NGHỊCH THỦY HÀN
// Lưu ý: VNGGames / NetEase không cung cấp Public API để tự động lấy ảnh
// Trang Cá Nhân từ ID game, nên thành viên đăng ký 1 lần bằng ảnh chụp thật
// trong game (lưu file ảnh cục bộ trong ./data/profiles/) để không bị hết hạn link.
// ============================================================================

const PROFILES_DATA_FILE = path.join(DATA_DIR, 'profiles.json');
const PROFILES_IMG_DIR = path.join(DATA_DIR, 'profiles');

if (!fs.existsSync(PROFILES_IMG_DIR)) {
    fs.mkdirSync(PROFILES_IMG_DIR, { recursive: true });
}

function loadProfilesData() {
    if (!fs.existsSync(PROFILES_DATA_FILE)) {
        fs.writeFileSync(PROFILES_DATA_FILE, JSON.stringify({ profiles: [] }, null, 2));
        return { profiles: [] };
    }
    try {
        const parsed = JSON.parse(fs.readFileSync(PROFILES_DATA_FILE, 'utf8'));
        if (!Array.isArray(parsed.profiles)) parsed.profiles = [];
        return parsed;
    } catch {
        return { profiles: [] };
    }
}

function saveProfilesData(data) {
    fs.writeFileSync(PROFILES_DATA_FILE, JSON.stringify(data, null, 2));
}

function isProfileAdmin(interaction) {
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

async function downloadImageToLocal(url, fileBaseName) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let ext = '.png';
    if (contentType.includes('jpeg') || contentType.includes('jpg')) ext = '.jpg';
    else if (contentType.includes('webp')) ext = '.webp';
    else if (contentType.includes('gif')) ext = '.gif';

    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    const fileName = `${fileBaseName}${ext}`;
    const fullPath = path.join(PROFILES_IMG_DIR, fileName);
    fs.writeFileSync(fullPath, buf);
    return fileName;
}

const profileCommands = [
    new SlashCommandBuilder()
        .setName('dang-ky-id')
        .setDescription('Lưu ID game & ảnh Trang Cá Nhân Nghịch Thủy Hàn để mọi người /check-id')
        .addStringOption(o =>
            o.setName('id_game')
                .setDescription('ID nhân vật (UID) trong Nghịch Thủy Hàn')
                .setRequired(true))
        .addStringOption(o =>
            o.setName('ten_nhan_vat')
                .setDescription('Tên nhân vật in-game (VD: Diêu Bông)')
                .setRequired(true))
        .addAttachmentOption(o =>
            o.setName('anh_profile')
                .setDescription('Ảnh chụp Trang Cá Nhân trong game')
                .setRequired(true))
        .addStringOption(o =>
            o.setName('server')
                .setDescription('Tên máy chủ (VD: Tứ Đương)')
                .setRequired(false))
        .addStringOption(o =>
            o.setName('bang_hoi')
                .setDescription('Tên bang hội (VD: Tokyo Manji 神)')
                .setRequired(false))
        .addIntegerOption(o =>
            o.setName('cap_do')
                .setDescription('Cấp độ nhân vật (VD: 79)')
                .setMinValue(1)
                .setMaxValue(200)
                .setRequired(false))
        .addStringOption(o =>
            o.setName('mon_phai')
                .setDescription('Môn phái (VD: Thần Tương, Toái Mộng, Tố Vấn, Thiết Y, Cửu Linh, Huyết Hà)')
                .setRequired(false))
        .addStringOption(o =>
            o.setName('trang_thai')
                .setDescription('Dòng trạng thái / danh hiệu (VD: Lang Quân Của Cửu iu ơi)')
                .setRequired(false))
        .addUserOption(o =>
            o.setName('chu_tai_khoan')
                .setDescription('[Admin] Gắn hồ sơ này cho một thành viên Discord khác')
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('check-id')
        .setDescription('Tra cứu và hiển thị ảnh Trang Cá Nhân Nghịch Thủy Hàn theo ID, tên hoặc @tag')
        .addStringOption(o =>
            o.setName('id_hoac_ten')
                .setDescription('Nhập ID game (UID) hoặc tên nhân vật in-game')
                .setRequired(false))
        .addUserOption(o =>
            o.setName('nguoi')
                .setDescription('Hoặc chọn thành viên Discord')
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('ds-id')
        .setDescription('Xem danh sách các ID Nghịch Thủy Hàn đã lưu trong server'),

    new SlashCommandBuilder()
        .setName('xoa-id')
        .setDescription('Xóa hồ sơ ID game đã lưu (chính chủ hoặc Admin)')
        .addStringOption(o =>
            o.setName('id_game')
                .setDescription('ID game (UID) cần xóa')
                .setRequired(true))
];

const PROFILE_CMD_NAMES = new Set(profileCommands.map(c => c.name));

async function handleProfileInteraction(interaction) {
    const cmd = interaction.commandName;
    const guildId = interaction.guildId;
    const pData = loadProfilesData();

    // 1. /dang-ky-id
    if (cmd === 'dang-ky-id') {
        const gameId = interaction.options.getString('id_game').trim();
        const charName = interaction.options.getString('ten_nhan_vat').trim();
        const attachment = interaction.options.getAttachment('anh_profile');
        const server = interaction.options.getString('server')?.trim() || 'Chưa cập nhật';
        const guildName = interaction.options.getString('bang_hoi')?.trim() || 'Chưa cập nhật';
        const level = interaction.options.getInteger('cap_do') || null;
        const sect = interaction.options.getString('mon_phai')?.trim() || 'Chưa cập nhật';
        const status = interaction.options.getString('trang_thai')?.trim() || '';
        const targetOwner = interaction.options.getUser('chu_tai_khoan');

        if (!attachment || !attachment.contentType || !attachment.contentType.startsWith('image/')) {
            return interaction.reply({ content: '❌ File `anh_profile` phải là hình ảnh (PNG, JPG, WEBP, GIF)!', ephemeral: true });
        }

        if (targetOwner && targetOwner.id !== interaction.user.id && !isProfileAdmin(interaction)) {
            return interaction.reply({ content: '⛔ Chỉ Admin mới được đăng ký hộ ID cho thành viên khác!', ephemeral: true });
        }

        const ownerId = targetOwner ? targetOwner.id : interaction.user.id;
        await interaction.deferReply();

        try {
            const safeId = gameId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
            const fileName = await downloadImageToLocal(attachment.url, `${guildId}_${safeId}_${Date.now()}`);

            const existingIdx = pData.profiles.findIndex(
                p => p.guildId === guildId && p.gameId.toLowerCase() === gameId.toLowerCase()
            );

            // Xóa ảnh cũ nếu cập nhật lại ID
            if (existingIdx !== -1 && pData.profiles[existingIdx].imageFile) {
                const oldPath = path.join(PROFILES_IMG_DIR, pData.profiles[existingIdx].imageFile);
                if (fs.existsSync(oldPath)) {
                    try { fs.unlinkSync(oldPath); } catch {}
                }
            }

            const record = {
                guildId,
                ownerId,
                gameId,
                charName,
                server,
                guildName,
                level,
                sect,
                status,
                imageFile: fileName,
                updatedAt: Date.now(),
                updatedBy: interaction.user.id
            };

            if (existingIdx !== -1) {
                pData.profiles[existingIdx] = record;
            } else {
                pData.profiles.push(record);
            }
            saveProfilesData(pData);

            const imgPath = path.join(PROFILES_IMG_DIR, fileName);
            const imgAtt = new AttachmentBuilder(imgPath, { name: fileName });

            const embed = new EmbedBuilder()
                .setColor(0xE67E9F)
                .setTitle(`✅ ĐÃ LƯU HỒ SƠ: ${charName}`)
                .setDescription(
                    `🆔 **ID Game:** \`${gameId}\`\n` +
                    `👤 **Discord:** <@${ownerId}>\n` +
                    `🌐 **Server:** ${server} | 🏰 **Bang:** ${guildName}\n` +
                    `⚔️ **Phái:** ${sect}${level ? ` | 🏅 **Cấp:** ${level}` : ''}` +
                    (status ? `\n💬 *${status}*` : '')
                )
                .setImage(`attachment://${fileName}`)
                .setFooter({ text: `Dùng /check-id id_hoac_ten:${gameId} để xem lại bất cứ lúc nào` })
                .setTimestamp();

            return interaction.editReply({ embeds: [embed], files: [imgAtt] });
        } catch (err) {
            console.error('Lỗi lưu ảnh profile:', err);
            return interaction.editReply('❌ Không tải được ảnh Trang Cá Nhân. Hãy thử gửi lại ảnh PNG/JPG nhỏ hơn nhé!');
        }
    }

    // 2. /check-id
    if (cmd === 'check-id') {
        const query = interaction.options.getString('id_hoac_ten')?.trim();
        const targetUser = interaction.options.getUser('nguoi');

        if (!query && !targetUser) {
            return interaction.reply({
                content: '⚠️ Hãy nhập **ID/tên nhân vật** vào ô `id_hoac_ten` hoặc chọn `@nguoi`!',
                ephemeral: true
            });
        }

        const guildProfiles = pData.profiles.filter(p => p.guildId === guildId);
        let found = null;

        if (query) {
            const q = query.toLowerCase();
            found =
                guildProfiles.find(p => p.gameId.toLowerCase() === q) ||
                guildProfiles.find(p => p.charName.toLowerCase() === q) ||
                guildProfiles.find(p => p.charName.toLowerCase().includes(q) || p.gameId.toLowerCase().includes(q));
        } else if (targetUser) {
            found = guildProfiles.find(p => p.ownerId === targetUser.id);
        }

        if (!found) {
            return interaction.reply({
                content:
                    '📭 Chưa có hồ sơ Trang Cá Nhân nào khớp với yêu cầu.\n' +
                    '• **Lưu ý:** Nghịch Thủy Hàn không mở API công khai để tự lấy ảnh từ ID.\n' +
                    '• Hãy dùng `/dang-ky-id` tải ảnh chụp Trang Cá Nhân trong game lên 1 lần, sau đó ai cũng `/check-id` ra ngay!',
                ephemeral: true
            });
        }

        const imgPath = path.join(PROFILES_IMG_DIR, found.imageFile || '');
        const files = [];
        const embed = new EmbedBuilder()
            .setColor(0xE67E9F)
            .setTitle(`🪪 TRANG CÁ NHÂN — ${found.charName}`)
            .setDescription(
                `🆔 **ID Game:** \`${found.gameId}\`\n` +
                `👤 **Chủ Discord:** <@${found.ownerId}>\n` +
                `🌐 **Server:** ${found.server || 'Chưa cập nhật'} | 🏰 **Bang:** ${found.guildName || 'Chưa cập nhật'}\n` +
                `⚔️ **Môn phái:** ${found.sect || 'Chưa cập nhật'}${found.level ? ` | 🏅 **Cấp:** ${found.level}` : ''}` +
                (found.status ? `\n💬 **Trạng thái:** *${found.status}*` : '')
            )
            .setFooter({ text: 'Cập nhật gần nhất' })
            .setTimestamp(found.updatedAt || Date.now());

        if (found.imageFile && fs.existsSync(imgPath)) {
            files.push(new AttachmentBuilder(imgPath, { name: found.imageFile }));
            embed.setImage(`attachment://${found.imageFile}`);
        }

        return interaction.reply({ embeds: [embed], files });
    }

    // 3. /ds-id
    if (cmd === 'ds-id') {
        const list = pData.profiles
            .filter(p => p.guildId === guildId)
            .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

        if (list.length === 0) {
            return interaction.reply('📭 Server chưa có ai lưu ID. Dùng `/dang-ky-id` để thêm hồ sơ đầu tiên!');
        }

        const lines = list.slice(0, 25).map((p, i) =>
            `${i + 1}. **${p.charName}** • ID: \`${p.gameId}\` • ${p.server || '?'}${p.level ? ` (LV.${p.level})` : ''} — <@${p.ownerId}>`
        );

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle(`📋 DANH SÁCH ID NGHỊCH THỦY HÀN (${list.length} hồ sơ)`)
            .setDescription(lines.join('\n'))
            .setFooter({ text: 'Dùng /check-id [ID hoặc tên] để xem ảnh Trang Cá Nhân' })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 4. /xoa-id
    if (cmd === 'xoa-id') {
        const gameId = interaction.options.getString('id_game').trim();
        const idx = pData.profiles.findIndex(
            p => p.guildId === guildId && p.gameId.toLowerCase() === gameId.toLowerCase()
        );

        if (idx === -1) {
            return interaction.reply({ content: `❌ Không tìm thấy hồ sơ có ID \`${gameId}\`.`, ephemeral: true });
        }

        const target = pData.profiles[idx];
        if (target.ownerId !== interaction.user.id && !isProfileAdmin(interaction)) {
            return interaction.reply({ content: '⛔ Bạn chỉ có thể xóa ID của chính mình (hoặc cần quyền Admin)!', ephemeral: true });
        }

        if (target.imageFile) {
            const imgPath = path.join(PROFILES_IMG_DIR, target.imageFile);
            if (fs.existsSync(imgPath)) {
                try { fs.unlinkSync(imgPath); } catch {}
            }
        }

        pData.profiles.splice(idx, 1);
        saveProfilesData(pData);
        return interaction.reply({ content: `🗑️ Đã xóa hồ sơ **${target.charName}** (ID: \`${target.gameId}\`).` });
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
    ...profileCommands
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

    // Tích hợp tra cứu ID & ảnh Trang Cá Nhân Nghịch Thủy Hàn
    if (PROFILE_CMD_NAMES.has(interaction.commandName)) {
        return handleProfileInteraction(interaction);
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
