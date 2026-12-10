require('dotenv').config();
const fs = require('fs');
const path = require('path');
const {
    Client,
    GatewayIntentBits,
    REST,
    Routes,
    SlashCommandBuilder,
    EmbedBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

// Bật GuildMembers để bot quét được toàn bộ thành viên theo Role khi dùng /check-vote
const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessages
    ]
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

// Khai báo Slash Commands
const commands = [
    // 1. Setup Scrim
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

    // 2. Thêm Scrim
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

    // 3. Xem lịch Scrim
    new SlashCommandBuilder()
        .setName('lich-scrim')
        .setDescription('Xem bảng lịch scrim bang chiến sắp tới'),

    // 4. Xóa Scrim
    new SlashCommandBuilder()
        .setName('xoa-scrim')
        .setDescription('Xóa một lịch scrim theo ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('Mã ID của lịch scrim cần xóa')
                .setRequired(true)),

    // 5. Tạo lịch nhắc vote Bang Chiến định kỳ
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

    // 6. Xem danh sách lịch nhắc vote
    new SlashCommandBuilder()
        .setName('ds-nhac-vote')
        .setDescription('Xem danh sách các lịch nhắc vote tự động đang bật'),

    // 7. Xóa lịch nhắc vote
    new SlashCommandBuilder()
        .setName('xoa-nhac-vote')
        .setDescription('Xóa một lịch nhắc vote tự động theo ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('Mã ID của lịch nhắc vote cần xóa')
                .setRequired(true)),

    // 8. Check vote & kêu gọi người chưa vote
    new SlashCommandBuilder()
        .setName('check-vote')
        .setDescription('Kiểm tra ai trong Role chưa báo danh trên Bảng Báo Danh và kêu gọi')
        .addRoleOption(option =>
            option.setName('role')
                .setDescription('Role cần kiểm tra danh sách vote')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('id_tin_nhan')
                .setDescription('ID tin nhắn Bảng Báo Danh (nếu bỏ trống bot sẽ tự tìm bảng gần nhất trong kênh)')
                .setRequired(false))
        .addBooleanOption(option =>
            option.setName('ping_luon')
                .setDescription('Tự động ping thẳng những người chưa vote ngay lập tức? (Mặc định: False - hiện nút bấm)')
                .setRequired(false))
        .addStringOption(option =>
            option.setName('loi_nhan')
                .setDescription('Lời nhắn kêu gọi đi kèm (Tùy chọn)')
                .setRequired(false))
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

// --- CÁC HÀM TIỆN ÍCH THỜI GIAN (MÚI GIỜ VN UTC+7) ---

function getNowVN() {
    // Trả về đối tượng Date phản ánh đúng giờ VN qua các hàm getUTC*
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

// Chuyển chuỗi thứ nhập vào ("2,4,6,CN" hoặc "3,7") thành mảng getUTCDay() [0..6] (0 = CN, 1 = T2 ... 6 = T7)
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
                daysSet.add(num - 1); // T2 -> 1, ..., T7 -> 6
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

// --- XỬ LÝ SLASH COMMANDS ---

client.on('interactionCreate', async interaction => {
    // XỬ LÝ NÚT BẤM PING KÊU GỌI TỪ LỆNH /check-vote
    if (interaction.isButton() && interaction.customId.startsWith('ping_unvoted_')) {
        const messageEmbed = interaction.message.embeds[0];
        if (!messageEmbed) {
            return interaction.reply({ content: '❌ Không tìm thấy dữ liệu danh sách chưa vote.', ephemeral: true });
        }

        // Trích xuất toàn bộ mention <@id> từ embed kết quả check-vote
        const fullText = [
            messageEmbed.description || '',
            ...(messageEmbed.fields || []).map(f => f.value)
        ].join('\n');

        const userIds = Array.from(new Set(
            [...fullText.matchAll(/<@!?(\d+)>/g)].map(m => m[1])
        ));

        if (userIds.length === 0) {
            return interaction.reply({ content: '✅ Không có ai trong danh sách chưa vote!', ephemeral: true });
        }

        const mentionsText = userIds.map(id => `<@${id}>`).join(' ');

        // Vô hiệu hóa nút sau khi bấm để tránh spam
        const disabledRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId('ping_done')
                .setLabel(`Đã kêu gọi ${userIds.length} thành viên`)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true)
        );

        await interaction.update({ components: [disabledRow] });

        // Gửi tin nhắn ping tách dòng nếu danh sách quá dài
        const header = `📢 **NHẮC NHỞ BÁO DANH BANG CHIẾN** (Bởi <@${interaction.user.id}>):\nAnh em có tên dưới đây vào báo danh gấp để Leader chốt đội hình nhé!\n\n`;
        const fullMessage = header + mentionsText;

        if (fullMessage.length <= 2000) {
            await interaction.followUp({ content: fullMessage });
        } else {
            await interaction.followUp({ content: header });
            let chunk = '';
            for (const id of userIds) {
                const tag = `<@${id}> `;
                if ((chunk + tag).length > 1950) {
                    await interaction.followUp({ content: chunk });
                    chunk = tag;
                } else {
                    chunk += tag;
                }
            }
            if (chunk) await interaction.followUp({ content: chunk });
        }
        return;
    }

    if (!interaction.isChatInputCommand()) return;

    const data = loadData();
    const guildId = interaction.guildId;

    if (!guildId) {
        return interaction.reply({ content: 'Lệnh này chỉ dùng được trong server!', ephemeral: true });
    }

    // ==========================================
    // 1. LỆNH /setup-scrim
    // ==========================================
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

    // ==========================================
    // 2. LỆNH /them-scrim
    // ==========================================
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

    // ==========================================
    // 3. LỆNH /lich-scrim (DESIGN MỚI GỌN ĐẸP)
    // ==========================================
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

    // ==========================================
    // 4. LỆNH /xoa-scrim
    // ==========================================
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

    // ==========================================
    // 5. LỆNH /nhac-vote (NHẮC VOTE TỰ ĐỘNG LẶP LẠI)
    // ==========================================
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

        // Xác định ngày bắt đầu làm mốc cho kiểu interval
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
            repeatType: repeatType, // 'daily' | 'weekdays' | 'interval'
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

    // ==========================================
    // 6. LỆNH /ds-nhac-vote
    // ==========================================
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

    // ==========================================
    // 7. LỆNH /xoa-nhac-vote
    // ==========================================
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
    // 8. LỆNH /check-vote (ĐỐI CHIẾU BẢNG BÁO DANH & KÊU GỌI)
    // ==========================================
    if (interaction.commandName === 'check-vote') {
        await interaction.deferReply();

        const targetRole = interaction.options.getRole('role');
        const messageIdInput = interaction.options.getString('id_tin_nhan')?.trim();
        const pingImmediately = interaction.options.getBoolean('ping_luon') ?? false;
        const customCallout = interaction.options.getString('loi_nhan') || 'Anh em có tên bên dưới vào báo danh gấp để Leader chốt đội hình nhé!';

        try {
            // 1. Lấy toàn bộ thành viên trong server để lọc theo Role
            await interaction.guild.members.fetch();
            const roleMembers = targetRole.members.filter(m => !m.user.bot);

            if (roleMembers.size === 0) {
                return interaction.editReply(`⚠️ Không tìm thấy thành viên nào (không tính bot) đang giữ role <@&${targetRole.id}>.`);
            }

            // 2. Tìm tin nhắn Bảng Báo Danh
            let targetMessage = null;
            if (messageIdInput) {
                try {
                    targetMessage = await interaction.channel.messages.fetch(messageIdInput);
                } catch {
                    return interaction.editReply(`❌ Không tìm thấy tin nhắn có ID \`${messageIdInput}\` trong kênh hiện tại! Hãy chạy lệnh này ngay tại kênh chứa Bảng Báo Danh.`);
                }
            } else {
                // Tự động tìm tin nhắn chứa "BẢNG BÁO DANH" trong 30 tin nhắn gần nhất của kênh
                const recentMessages = await interaction.channel.messages.fetch({ limit: 30 });
                targetMessage = recentMessages.find(m => {
                    const hasTitleInContent = m.content && m.content.toUpperCase().includes('BẢNG BÁO DANH');
                    const hasTitleInEmbed = m.embeds.some(e =>
                        (e.title && e.title.toUpperCase().includes('BẢNG BÁO DANH')) ||
                        (e.description && e.description.toUpperCase().includes('BẢNG BÁO DANH'))
                    );
                    return hasTitleInContent || hasTitleInEmbed;
                });

                if (!targetMessage) {
                    return interaction.editReply('❌ Không tự tìm thấy tin nhắn **BẢNG BÁO DANH** nào gần đây trong kênh này. Hãy copy ID tin nhắn Bảng Báo Danh và dán vào ô `id_tin_nhan`!');
                }
            }

            // 3. Gom toàn bộ văn bản từ content + embeds của Bảng Báo Danh để trích xuất người đã vote (kể cả Báo Bận)
            let boardText = targetMessage.content || '';
            for (const emb of targetMessage.embeds) {
                if (emb.title) boardText += '\n' + emb.title;
                if (emb.description) boardText += '\n' + emb.description;
                if (emb.fields) {
                    for (const f of emb.fields) {
                        boardText += `\n${f.name}\n${f.value}`;
                    }
                }
            }

            // Trích xuất tất cả User ID dạng <@123456> hoặc <@!123456>
            const votedIds = new Set(
                [...boardText.matchAll(/<@!?(\d+)>/g)].map(match => match[1])
            );

            // Trích xuất thêm tên hiển thị dạng @Tên (nếu tin nhắn bị hiển thị dạng text @Tên mà không phải raw mention)
            const votedDisplayNames = new Set(
                [...boardText.matchAll(/@([^\n(@]+)/g)].map(m => m[1].trim().toLowerCase())
            );

            // 4. Lọc ra những thành viên thuộc Role nhưng CHƯA có mặt trong Bảng Báo Danh
            const votedMembers = [];
            const unvotedMembers = [];

            roleMembers.forEach(member => {
                const isIdMatched = votedIds.has(member.id);
                const displayNameLower = member.displayName.toLowerCase();
                const usernameLower = member.user.username.toLowerCase();
                const isNameMatched = votedDisplayNames.has(displayNameLower) || votedDisplayNames.has(usernameLower);

                if (isIdMatched || isNameMatched) {
                    votedMembers.push(member);
                } else {
                    unvotedMembers.push(member);
                }
            });

            // 5. Tạo Embed kết quả đối chiếu
            const boardLink = `https://discord.com/channels/${guildId}/${interaction.channelId}/${targetMessage.id}`;
            const embed = new EmbedBuilder()
                .setColor(unvotedMembers.length === 0 ? 0x2ECC71 : 0xE74C3C)
                .setTitle('📊 KẾT QUẢ KIỂM TRA BÁO DANH BANG CHIẾN')
                .setDescription(
                    `🎯 **Role kiểm tra:** <@&${targetRole.id}>\n` +
                    `📋 **Bảng đối chiếu:** [Nhấn để xem Bảng Báo Danh](${boardLink})\n` +
                    `━━━━━━━━━━━━━━━━━━━━━━\n` +
                    `👥 **Tổng quân số Role:** \`${roleMembers.size}\` người\n` +
                    `✅ **Đã báo danh / Báo bận:** \`${votedMembers.length}\` người\n` +
                    `❌ **Chưa báo danh:** \`${unvotedMembers.length}\` người`
                )
                .setTimestamp();

            if (unvotedMembers.length === 0) {
                embed.addFields({
                    name: '🎉 Tuyệt vời!',
                    value: '100% thành viên trong role đã hoàn tất báo danh!'
                });
                return interaction.editReply({ embeds: [embed] });
            }

            // Chia danh sách chưa vote thành nhiều field nếu quá dài (giới hạn 1024 ký tự/field)
            const unvotedTags = unvotedMembers.map((m, idx) => `${idx + 1}. <@${m.id}>`);
            let currentChunk = '';
            let part = 1;

            for (const line of unvotedTags) {
                if ((currentChunk + '\n' + line).length > 1000) {
                    embed.addFields({
                        name: part === 1 ? `⚠️ Danh sách chưa báo danh (${unvotedMembers.length} người)` : `⚠️ Danh sách chưa báo danh (tiếp)`,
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
                    name: part === 1 ? `⚠️ Danh sách chưa báo danh (${unvotedMembers.length} người)` : `⚠️ Danh sách chưa báo danh (tiếp)`,
                    value: currentChunk
                });
            }

            // Nếu chọn ping_luon = true thì gửi tin nhắn ping thẳng luôn, ngược lại gắn nút bấm kêu gọi
            if (pingImmediately) {
                await interaction.editReply({ embeds: [embed] });

                const mentionsOnly = unvotedMembers.map(m => `<@${m.id}>`).join(' ');
                const calloutMsg = `📢 **KÊU GỌI BÁO DANH BANG CHIẾN:**\n${customCallout}\n\n${mentionsOnly}`;

                if (calloutMsg.length <= 2000) {
                    await interaction.followUp({ content: calloutMsg });
                } else {
                    await interaction.followUp({ content: `📢 **KÊU GỌI BÁO DANH BANG CHIẾN:**\n${customCallout}` });
                    let chunk = '';
                    for (const m of unvotedMembers) {
                        const tag = `<@${m.id}> `;
                        if ((chunk + tag).length > 1950) {
                            await interaction.followUp({ content: chunk });
                            chunk = tag;
                        } else {
                            chunk += tag;
                        }
                    }
                    if (chunk) await interaction.followUp({ content: chunk });
                }
            } else {
                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId(`ping_unvoted_${Date.now()}`)
                        .setLabel(`📢 Ping Kêu Gọi ${unvotedMembers.length} Người Chưa Vote`)
                        .setStyle(ButtonStyle.Danger)
                );
                await interaction.editReply({ embeds: [embed], components: [row] });
            }

        } catch (err) {
            console.error('Lỗi khi chạy /check-vote:', err);
            return interaction.editReply('❌ Đã xảy ra lỗi khi kiểm tra danh sách. Hãy chắc chắn bạn đã bật **Server Members Intent** cho bot trên Discord Developer Portal!');
        }
    }
});

// --- VÒNG LẶP KIỂM TRA MỖI 30 GIÂY (SCRIM + NHẮC VOTE ĐỊNH KỲ) ---

setInterval(async () => {
    const data = loadData();
    const now = Date.now();
    const vnNow = getNowVN();
    const currentHour = vnNow.getUTCHours();
    const currentMinute = vnNow.getUTCMinutes();
    const currentDayOfWeek = vnNow.getUTCDay(); // 0 (CN) -> 6 (T7)
    const todayStr = getTodayDateStringVN();

    let hasChanges = false;

    // 1. Kiểm tra nhắc mở vote Scrim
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

    // Dọn dẹp Scrim đã qua hơn 24h
    const prevScrimLen = data.scrims.length;
    data.scrims = data.scrims.filter(s => s.matchTimestamp > (now - 86400000));
    if (data.scrims.length !== prevScrimLen) hasChanges = true;

    // 2. Kiểm tra nhắc vote Bang Chiến tự động lặp lại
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
