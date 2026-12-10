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
    PermissionFlagsBits
} = require('discord.js');

const client = new Client({
    intents: [GatewayIntentBits.Guilds]
});

// Đường dẫn lưu trữ dữ liệu JSON
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'scrims.json');

if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadData() {
    if (!fs.existsSync(DATA_FILE)) {
        const defaultData = { guilds: {}, scrims: [] };
        fs.writeFileSync(DATA_FILE, JSON.stringify(defaultData, null, 2));
        return defaultData;
    }
    return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}

function saveData(data) {
    fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

// Khai báo Slash Commands
const commands = [
    new SlashCommandBuilder()
        .setName('setup-scrim')
        .setDescription('Cấu hình kênh thông báo và Role Leader nhận ping mở vote')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addChannelOption(option =>
            option.setName('kenh')
                .setDescription('Kênh sẽ gửi thông báo nhắc mở vote')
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
                .setDescription('Ngày thi đấu theo định dạng DD/MM/YYYY (VD: 15/12/2026)')
                .setRequired(true))
        .addStringOption(option =>
            option.setName('gio')
                .setDescription('Giờ thi đấu theo định dạng HH:mm - 24h (VD: 20:30)')
                .setRequired(true))
        .addNumberOption(option =>
            option.setName('nhac_truoc_ngay')
                .setDescription('Nhắc mở vote trước giờ đánh bao nhiêu ngày? (Mặc định: 3 ngày, VD: 3, 4, 5)')
                .setMinValue(0.1)
                .setMaxValue(30)
                .setRequired(false))
        .addStringOption(option =>
            option.setName('ghi_chu')
                .setDescription('Ghi chú thêm (VD: Đánh BO3, ưu tiên team chính...)')
                .setRequired(false)),

    new SlashCommandBuilder()
        .setName('lich-scrim')
        .setDescription('Xem danh sách lịch scrim bang chiến sắp tới'),

    new SlashCommandBuilder()
        .setName('xoa-scrim')
        .setDescription('Xóa một lịch scrim theo ID')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('Mã ID của lịch scrim cần xóa (xem trong /lich-scrim)')
                .setRequired(true))
].map(cmd => cmd.toJSON());

// Đăng ký lệnh lên Discord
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

// Hàm chuyển đổi chuỗi DD/MM/YYYY và HH:mm sang Timestamp (múi giờ Việt Nam UTC+7)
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

// Xử lý tương tác lệnh
client.on('interactionCreate', async interaction => {
    if (!interaction.isChatInputCommand()) return;

    const data = loadData();
    const guildId = interaction.guildId;

    if (!guildId) {
        return interaction.reply({ content: 'Lệnh này chỉ dùng được trong server!', ephemeral: true });
    }

    // 1. Lệnh /setup-scrim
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
            .setTitle('✅ Đã cấu hình hệ thống Scrim')
            .addFields(
                { name: 'Kênh thông báo', value: `<#${channel.id}>`, inline: true },
                { name: 'Role Leader nhận ping', value: `<@&${role.id}>`, inline: true }
            )
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 2. Lệnh /them-scrim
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
        const remindBeforeDays = interaction.options.getNumber('nhac_truoc_ngay') ?? 3; // Mặc định 3 ngày
        const note = interaction.options.getString('ghi_chu') || 'Không có';

        const matchTimestamp = parseDateTimeVN(dateStr, timeStr);
        if (!matchTimestamp) {
            return interaction.reply({
                content: '❌ Sai định dạng ngày hoặc giờ! Vui lòng nhập đúng chuẩn:\n- Ngày: `DD/MM/YYYY` (VD: `15/12/2026`)\n- Giờ: `HH:mm` (VD: `20:30`)',
                ephemeral: true
            });
        }

        if (matchTimestamp <= Date.now()) {
            return interaction.reply({
                content: '❌ Thời gian thi đấu phải nằm ở tương lai!',
                ephemeral: true
            });
        }

        const remindTimestamp = matchTimestamp - (remindBeforeDays * 24 * 60 * 60 * 1000);
        const scrimId = Math.random().toString(36).substring(2, 7).toUpperCase();

        // Nếu thời điểm nhắc vote đã trôi qua (ví dụ kèo gấp đánh trong 1-2 ngày tới), đánh dấu đã qua mốc tự động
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
            ? `⚠️ Đã qua mốc trước ${remindBeforeDays} ngày (kèo gấp, Leader chủ động mở vote sớm nhé!)`
            : `<t:${remindUnix}:F> (Trước ${remindBeforeDays} ngày)`;

        const embed = new EmbedBuilder()
            .setColor(0xE67E22)
            .setTitle(`⚔️ Đã lên lịch Scrim mới [ID: ${scrimId}]`)
            .addFields(
                { name: 'Đối thủ', value: `**${opponent}**`, inline: true },
                { name: 'Thời gian đánh', value: `<t:${matchUnix}:F> (<t:${matchUnix}:R>)`, inline: true },
                { name: 'Mốc nhắc mở Vote', value: remindDisplay, inline: false },
                { name: 'Ghi chú', value: note, inline: false }
            )
            .setFooter({ text: `Người tạo: ${interaction.user.username}` })
            .setTimestamp();

        return interaction.reply({ embeds: [embed] });
    }

    // 3. Lệnh /lich-scrim
    if (interaction.commandName === 'lich-scrim') {
        const now = Date.now();
        const upcomingScrims = data.scrims
            .filter(s => s.guildId === guildId && s.matchTimestamp > (now - 3600000))
            .sort((a, b) => a.matchTimestamp - b.matchTimestamp);

        if (upcomingScrims.length === 0) {
            return interaction.reply({ content: '📭 Hiện tại không có lịch scrim bang chiến nào sắp tới.' });
        }

        const embed = new EmbedBuilder()
            .setColor(0x3498DB)
            .setTitle('📅 Lịch Scrim Bang Chiến Sắp Tới')
            .setTimestamp();

        upcomingScrims.forEach(s => {
            const matchUnix = Math.floor(s.matchTimestamp / 1000);
            const remindUnix = Math.floor(s.remindTimestamp / 1000);
            const daysLabel = s.remindBeforeDays ?? 3;
            const statusText = s.notified
                ? '✅ Đã tới/qua mốc mở vote'
                : `⏳ Nhắc vote lúc <t:${remindUnix}:F> (trước ${daysLabel} ngày)`;

            embed.addFields({
                name: `🆔 \`${s.id}\` | VS **${s.opponent}**`,
                value: `• **Giờ đánh:** <t:${matchUnix}:F> (<t:${matchUnix}:R>)\n• **Mở vote:** ${statusText}\n• **Ghi chú:** ${s.note}`,
                inline: false
            });
        });

        return interaction.reply({ embeds: [embed] });
    }

    // 4. Lệnh /xoa-scrim
    if (interaction.commandName === 'xoa-scrim') {
        const idToDelete = interaction.options.getString('id').trim().toUpperCase();
        const index = data.scrims.findIndex(s => s.guildId === guildId && s.id === idToDelete);

        if (index === -1) {
            return interaction.reply({ content: `❌ Không tìm thấy lịch scrim nào có ID \`${idToDelete}\`.`, ephemeral: true });
        }

        const removed = data.scrims.splice(index, 1)[0];
        saveData(data);

        return interaction.reply({ content: `🗑️ Đã xóa lịch scrim với **${removed.opponent}** (ID: \`${idToDelete}\`).` });
    }
});

// Vòng lặp kiểm tra mỗi 60 giây để gửi thông báo mở vote
setInterval(async () => {
    const data = loadData();
    const now = Date.now();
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
                            .setTitle(`📢 ĐẾN HẠN MỞ VOTE SCRIM (TRƯỚC ${daysLabel} NGÀY)!`)
                            .setDescription(`Các Leader mở vote điểm danh sớm để anh em chốt lịch và xếp đội hình nhé!`)
                            .addFields(
                                { name: 'Đối thủ', value: `**${scrim.opponent}**`, inline: true },
                                { name: 'Thời gian thi đấu', value: `<t:${matchUnix}:F> (<t:${matchUnix}:R>)`, inline: true },
                                { name: 'Ghi chú', value: scrim.note, inline: false }
                            )
                            .setFooter({ text: `Mã Scrim: ${scrim.id}` })
                            .setTimestamp();

                        await channel.send({
                            content: `<@&${guildConfig.leaderRoleId}> Đến giờ mở vote điểm danh cho kèo scrim sắp tới rồi!`,
                            embeds: [embed]
                        });
                    }
                } catch (err) {
                    console.error(`Lỗi gửi thông báo cho scrim ${scrim.id}:`, err);
                }
            }
            scrim.notified = true;
            hasChanges = true;
        }
    }

    // Dọn dẹp các lịch scrim đã qua hơn 24 tiếng
    const initialLength = data.scrims.length;
    data.scrims = data.scrims.filter(s => s.matchTimestamp > (now - 86400000));
    if (data.scrims.length !== initialLength) {
        hasChanges = true;
    }

    if (hasChanges) {
        saveData(data);
    }
}, 60 * 1000);

client.once('ready', () => {
    console.log(`Bot đã online với tên: ${client.user.tag}`);
});

client.login(process.env.TOKEN);
