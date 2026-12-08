const { SlashCommandBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const { createChannelsEmbed } = require('./embeds.js');

function parseList(input) {
    return input.split(/(?:\d+\.\s*|[\n,])/).map(name => name.trim()).filter(name => name.length > 0);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('add-channels')
        .setDescription('Tworzy wiele kanałów tekstowych lub głosowych w wybranej kategorii')
        .addStringOption(opt => opt.setName('lista').setDescription('np. 1.my-bad-sorry 2.thanks lub po przecinkach').setRequired(true))
        .addChannelOption(opt => opt.setName('kategoria').setDescription('Wybierz kategorię').addChannelTypes(ChannelType.GuildCategory).setRequired(false))
        .addBooleanOption(opt => opt.setName('voice').setDescription('Czy kanały mają być głosowe?').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        await interaction.deferReply();
        const input = interaction.options.getString('lista');
        const category = interaction.options.getChannel('kategoria');
        const isVoice = interaction.options.getBoolean('voice') || false;

        const channelNames = parseList(input).map(n => n.toLowerCase().replace(/\s+/g, '-'));
        if (channelNames.length === 0) return interaction.editReply('❌ Nie wykryłem żadnych nazw!');

        const created = [], failed = [];
        const channelType = isVoice ? ChannelType.GuildVoice : ChannelType.GuildText;

        for (const name of channelNames) {
            try {
                const channelOptions = { name, type: channelType };
                if (category) channelOptions.parent = category.id;
                const channel = await interaction.guild.channels.create(channelOptions);
                created.push(channel.name);
            } catch {
                failed.push(name);
            }
        }

        const embed = createChannelsEmbed(interaction, created, failed, category, isVoice);
        return interaction.editReply({ embeds: [embed] });
    }
};