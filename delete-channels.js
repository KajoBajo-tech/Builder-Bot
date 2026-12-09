const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { createDeleteEmbed } = require('./embeds.js');

function parseList(input) {
    return input.split(/(?:\d+\.\s*|[\n,])/).map(name => name.trim()).filter(name => name.length > 0);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('delete-channels')
        .setDescription('Usuwa wybrane kanały lub WSZYSTKIE kanały tekstowe/głosowe')
        .addStringOption(opt => opt.setName('lista').setDescription('Nazwy lub ID kanałów do usunięcia').setRequired(false))
        .addBooleanOption(opt => opt.setName('wszystkie').setDescription('⚠️ Czy na pewno usunąć WSZYSTKIE kanały?').setRequired(false))
        .addChannelOption(opt => opt.setName('pomin').setDescription('Wybierz kanał, którego bot MA NIE USUWAĆ').addChannelTypes(ChannelType.GuildText, ChannelType.GuildVoice).setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        await interaction.deferReply();
        const input = interaction.options.getString('lista');
        const deleteAll = interaction.options.getBoolean('wszystkie') || false;
        const safeChannel = interaction.options.getChannel('pomin');

        if (deleteAll) {
            const channels = await interaction.guild.channels.fetch();
            let deletedCount = 0;

            for (const [, channel] of channels) {
                if (channel && (channel.type === ChannelType.GuildText || channel.type === ChannelType.GuildVoice)) {
                    if (channel.id === interaction.channelId) continue;
                    if (safeChannel && channel.id === safeChannel.id) continue;
                    try {
                        await channel.delete();
                        deletedCount++;
                    } catch {}
                }
            }

            const embed = createDeleteEmbed(interaction, deletedCount, [], true, safeChannel);
            await interaction.editReply({ embeds: [embed] });
            if (!safeChannel || safeChannel.id !== interaction.channelId) {
                setTimeout(() => interaction.channel?.delete().catch(() => {}), 2000);
            }
            return;
        }

        if (!input) return interaction.editReply('❌ Podaj listę kanałów LUB wybierz opcję `wszystkie: Tak`!');

        const targets = parseList(input);
        const allChannels = await interaction.guild.channels.fetch();
        const deleted = [], failed = [];
        let deleteCurrentLater = false;

        for (const rawTarget of targets) {
            const cleanId = rawTarget.replace(/[<#>]/g, '').trim();
            const lowerTarget = rawTarget.toLowerCase();
            const slugTarget = lowerTarget.replace(/\s+/g, '-');
            const found = allChannels.find(ch => ch && (
                ch.id === cleanId ||
                ch.name.toLowerCase() === lowerTarget ||
                ch.name.toLowerCase() === slugTarget
            ));
            if (found) {
                if (safeChannel && found.id === safeChannel.id) {
                    failed.push(`${found.name} (chroniony)`);
                    continue;
                }
                if (found.id === interaction.channelId) {
                    deleteCurrentLater = true;
                    deleted.push(found.name);
                    continue;
                }
                try {
                    await found.delete();
                    deleted.push(found.name);
                } catch {
                    failed.push(rawTarget);
                }
            } else {
                failed.push(rawTarget);
            }
        }

        const embed = createDeleteEmbed(interaction, deleted, failed, false, safeChannel);
        await interaction.editReply({ embeds: [embed] }).catch(() => {});
        if (deleteCurrentLater) {
            setTimeout(() => interaction.channel?.delete().catch(() => {}), 2000);
        }
    }
};