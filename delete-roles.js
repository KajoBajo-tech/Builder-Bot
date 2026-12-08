const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const { createDeleteRolesEmbed } = require('./embeds.js');

function parseList(input) {
    return input.split(/(?:\d+\.\s*|[\n,])/).map(name => name.trim()).filter(name => name.length > 0);
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('delete-roles')
        .setDescription('Usuwa wybrane role lub WSZYSTKIE role na serwerze')
        .addStringOption(opt => opt.setName('lista').setDescription('Nazwy lub ID ról do usunięcia').setRequired(false))
        .addBooleanOption(opt => opt.setName('wszystkie').setDescription('⚠️ Czy na pewno usunąć WSZYSTKIE role?').setRequired(false))
        .addRoleOption(opt => opt.setName('pomin').setDescription('Wybierz rolę, której bot MA NIE USUWAĆ').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        await interaction.deferReply();
        const input = interaction.options.getString('lista');
        const deleteAll = interaction.options.getBoolean('wszystkie') || false;
        const safeRole = interaction.options.getRole('pomin');

        if (deleteAll) {
            const roles = await interaction.guild.roles.fetch();
            let deletedCount = 0;

            for (const [, role] of roles) {
                if (!role || role.id === interaction.guild.id || role.managed || !role.editable) continue;
                if (safeRole && role.id === safeRole.id) continue;
                try {
                    await role.delete();
                    deletedCount++;
                } catch {}
            }

            const embed = createDeleteRolesEmbed(interaction, deletedCount, [], true, safeRole);
            return interaction.editReply({ embeds: [embed] });
        }

        if (!input) return interaction.editReply('❌ Podaj listę ról LUB wybierz opcję `wszystkie: Tak`!');

        const targets = parseList(input);
        const allRoles = await interaction.guild.roles.fetch();
        const deleted = [], failed = [];

        for (const target of targets) {
            const cleanTarget = target.replace(/[<@&>]/g, '').toLowerCase();
            const found = allRoles.find(r => r && (r.id === cleanTarget || r.name.toLowerCase() === cleanTarget));
            
            if (found) {
                if (found.id === interaction.guild.id || found.managed || !found.editable) {
                    failed.push(`${found.name} (brak uprawnień/systemowa)`);
                    continue;
                }
                if (safeRole && found.id === safeRole.id) {
                    failed.push(`${found.name} (chroniona)`);
                    continue;
                }
                try {
                    await found.delete();
                    deleted.push(found.name);
                } catch {
                    failed.push(found.name);
                }
            } else {
                failed.push(target);
            }
        }

        const embed = createDeleteRolesEmbed(interaction, deleted, failed, false, safeRole);
        return interaction.editReply({ embeds: [embed] });
    }
};