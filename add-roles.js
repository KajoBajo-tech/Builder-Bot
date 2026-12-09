const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createRolesEmbed } = require('./embeds.js');

function parseList(input) {
    return input.split(/(?:\d+\.\s*|[\n,])/).map(name => name.trim()).filter(name => name.length > 0);
}

function parseColors(input) {
    if (!input) return [];
    return input.split(/[\s,\n]+/).map(c => c.trim()).filter(c => c.length > 0).map(c => {
        const hex = c.startsWith('#') ? c : `#${c}`;
        if (/^#[A-Fa-f0-9]{6}$/.test(hex)) return hex;
        if (/^#[A-Fa-f0-9]{3}$/.test(hex)) {
            return `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`;
        }
        return null;
    });
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('add-roles')
        .setDescription('Tworzy wiele ról na raz i opcjonalnie nadaje im kolory HEX')
        .addStringOption(opt => opt.setName('role').setDescription('Lista ról, np. 1.Właściciel 2.Admin').setRequired(true))
        .addStringOption(opt => opt.setName('kolory').setDescription('Lista kolorów HEX po kolei, np. #ff0000, #00ff00').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        await interaction.deferReply();
        const roleNames = parseList(interaction.options.getString('role'));
        const colorsList = parseColors(interaction.options.getString('kolory'));

        if (roleNames.length === 0) return interaction.editReply('❌ Nie wykryłem żadnych nazw ról!');

        const created = [], failed = [];
        for (let i = 0; i < roleNames.length; i++) {
            const roleName = roleNames[i];
            const color = colorsList[i] || null;
            try {
                const roleOptions = { name: roleName };
                if (color) roleOptions.color = color;
                const role = await interaction.guild.roles.create(roleOptions);
                created.push({ name: role.name, color: color || 'domyślny' });
            } catch {
                failed.push(roleName);
            }
        }

        const embed = createRolesEmbed(interaction, created, failed);
        return interaction.editReply({ embeds: [embed] });
    }
};