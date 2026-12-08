const { EmbedBuilder } = require('discord.js');

const COLORS = {
    SUCCESS: 0x57F287,
    WARNING: 0xFEE75C,
    ERROR:   0xED4245,
    PURPLE:  0x5865F2
};

function createChannelsEmbed(interaction, created, failed, category, isVoice) {
    const icon = isVoice ? '🔊' : '#';
    const typeLabel = isVoice ? 'Głosowe' : 'Tekstowe';
    
    const embed = new EmbedBuilder()
        .setTitle('⚡ Zbudowano Nowe Kanały')
        .setColor(failed.length > 0 ? COLORS.WARNING : COLORS.SUCCESS)
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }) || null)
        .addFields(
            { name: '📂 Kategoria', value: category ? `**${category.name}**` : '`Brak (Główna)`', inline: true },
            { name: '🎙️ Typ', value: `\`${typeLabel}\``, inline: true },
            { name: '📊 Razem', value: `**${created.length}** / **${created.length + failed.length}**`, inline: true }
        )
        .setTimestamp()
        .setFooter({ 
            text: `System Zarządzania Kanałami • Wywołano przez ${interaction.user.tag}`, 
            iconURL: interaction.user.displayAvatarURL() 
        });

    if (created.length > 0) {
        const channelList = created.map(n => `• ${icon} **${n}**`).join('\n');
        embed.addFields({ name: '✅ Utworzone Kanały', value: channelList.length > 1024 ? channelList.slice(0, 1020) + '...' : channelList });
    }

    if (failed.length > 0) {
        embed.addFields({ name: '⚠️ Błędy', value: failed.map(f => `• \`${f}\``).join('\n') });
    }

    return embed;
}

function createRolesEmbed(interaction, created, failed) {
    const embed = new EmbedBuilder()
        .setTitle('🎭 Stworzono Nowe Role')
        .setColor(failed.length > 0 ? COLORS.WARNING : COLORS.PURPLE)
        .setThumbnail(interaction.guild.iconURL({ dynamic: true }) || null)
        .addFields(
            { name: '📊 Liczba ról', value: `\`${created.length}\``, inline: true }
        )
        .setTimestamp()
        .setFooter({ 
            text: `System Zarządzania Rolami • Wywołano przez ${interaction.user.tag}`, 
            iconURL: interaction.user.displayAvatarURL() 
        });

    if (created.length > 0) {
        const roleList = created.map(r => `• **${r.name}** — Kolor: \`${r.color}\``).join('\n');
        embed.addFields({ name: '✅ Lista Utworzonych Ról', value: roleList.length > 1024 ? roleList.slice(0, 1020) + '...' : roleList });
    }

    if (failed.length > 0) {
        embed.addFields({ name: '⚠️ Błędy', value: failed.map(f => `• \`${f}\``).join('\n') });
    }

    return embed;
}

function createDeleteEmbed(interaction, deleted, failed, isAll = false) {
    const embed = new EmbedBuilder()
        .setTitle(isAll ? '💥 Masowe Usuwanie Kanałów' : '🗑️ Usunięto Kanały')
        .setColor(COLORS.ERROR)
        .setTimestamp()
        .setFooter({ 
            text: `System Czyszczenia • Wywołano przez ${interaction.user.tag}`, 
            iconURL: interaction.user.displayAvatarURL() 
        });

    if (isAll) {
        embed.setDescription(`Wyczyszczono **${deleted}** kanałów z serwera! Ten kanał zniknie za 2 sekundy... 💣`);
    } else {
        embed.addFields(
            { name: '📊 Usunięto', value: `\`${deleted.length}\` kanałów`, inline: true }
        );

        if (deleted.length > 0) {
            embed.addFields({ name: '✅ Usunięte Kanały', value: deleted.map(d => `• ~~\`${d}\`~~`).join('\n') });
        }

        if (failed.length > 0) {
            embed.addFields({ name: '⚠️ Nie znaleziono / Błąd', value: failed.map(f => `• \`${f}\``).join('\n') });
        }
    }

    return embed;
}

module.exports = { createChannelsEmbed, createRolesEmbed, createDeleteEmbed };