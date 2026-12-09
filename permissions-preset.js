const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
} = require('discord.js');

// Gotowe motywy uprawnień
const PRESETS = {
  admin_only: {
    name: '🔒 Nikt oprócz Admina',
    description: 'Kanał całkowicie ukryty przed zwykłymi członkami i @everyone. Pełny dostęp tylko dla Admina.',
    apply: (guild, adminRole, memberRole) => [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: memberRole.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: adminRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
        ],
      },
    ],
  },

  read_only: {
    name: '📢 Ogłoszenia (Tylko do odczytu)',
    description: 'Członkowie widzą kanał i historię, ale pisać i zarządzać może tylko Admin.',
    apply: (guild, adminRole, memberRole) => [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: memberRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.ReadMessageHistory,
        ],
        deny: [
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.CreatePublicThreads,
          PermissionFlagsBits.CreatePrivateThreads,
          PermissionFlagsBits.AddReactions,
        ],
      },
      {
        id: adminRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.MentionEveryone,
        ],
      },
    ],
  },

  public_chat: {
    name: '💬 Publiczny czat dla członków',
    description: 'Ukryty przed niezweryfikowanymi (@everyone), otwarty do rozmów dla zwykłych członków i Admina.',
    apply: (guild, adminRole, memberRole) => [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: memberRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.AddReactions,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
        ],
        deny: [
          PermissionFlagsBits.MentionEveryone,
          PermissionFlagsBits.ManageMessages,
        ],
      },
      {
        id: adminRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.Speak,
        ],
      },
    ],
  },

  tickets_archive: {
    name: '📁 Archiwum / Zamknięty ticket',
    description: 'Nikt nie może pisać. Widoczne tylko dla Admina (członkowie tracą podgląd).',
    apply: (guild, adminRole, memberRole) => [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
      },
      {
        id: memberRole.id,
        deny: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages],
      },
      {
        id: adminRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.ReadMessageHistory,
        ],
        deny: [PermissionFlagsBits.SendMessages],
      },
    ],
  },

  media_only: {
    name: '🖼️ Galeria / Tylko zdjęcia i pliki',
    description: 'Członkowie mogą wysyłać załączniki, ale bez pingowania i wątków. Admin ma pełną kontrolę.',
    apply: (guild, adminRole, memberRole) => [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: memberRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AddReactions,
        ],
        deny: [
          PermissionFlagsBits.MentionEveryone,
          PermissionFlagsBits.CreatePublicThreads,
          PermissionFlagsBits.CreatePrivateThreads,
        ],
      },
      {
        id: adminRole.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageMessages,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
    ],
  },
};

// Definicja komendy slash
const commandData = new SlashCommandBuilder()
  .setName('szablon-uprawnien')
  .setDescription('Ustawia gotowy szablon uprawnień na kanale lub całej kategorii')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
  .addStringOption((option) =>
    option
      .setName('motyw')
      .setDescription('Wybierz szablon uprawnień')
      .setRequired(true)
      .addChoices(
        { name: '🔒 Nikt oprócz Admina', value: 'admin_only' },
        { name: '📢 Ogłoszenia (Tylko do odczytu)', value: 'read_only' },
        { name: '💬 Publiczny czat dla członków', value: 'public_chat' },
        { name: '📁 Archiwum / Zamknięty ticket', value: 'tickets_archive' },
        { name: '🖼️ Galeria / Tylko zdjęcia i pliki', value: 'media_only' }
      )
  )
  .addRoleOption((option) =>
    option
      .setName('rola_admin')
      .setDescription('Wskaż rolę Administratora / Staffu')
      .setRequired(true)
  )
  .addRoleOption((option) =>
    option
      .setName('rola_czlonek')
      .setDescription('Wskaż rolę zwykłego członka serwera')
      .setRequired(true)
  )
  .addChannelOption((option) =>
    option
      .setName('kanal')
      .setDescription('Kanał lub kategoria do ustawienia (domyślnie obecny kanał)')
      .addChannelTypes(
        ChannelType.GuildText,
        ChannelType.GuildVoice,
        ChannelType.GuildCategory,
        ChannelType.GuildAnnouncement,
        ChannelType.GuildForum
      )
      .setRequired(false)
  )
  .addBooleanOption((option) =>
    option
      .setName('synchronizuj_kategorie')
      .setDescription('Jeśli wybrałeś kategorię: czy zsynchronizować wszystkie kanały w środku?')
      .setRequired(false)
  );

// Obsługa wykonania komendy
async function handlePresetCommand(interaction) {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'szablon-uprawnien') return;
  if (!interaction.guild) {
    return interaction.reply({ content: '❌ Ta komenda działa tylko na serwerze.', flags: MessageFlags.Ephemeral });
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const presetKey = interaction.options.getString('motyw', true);
    const adminRole = interaction.options.getRole('rola_admin', true);
    const memberRole = interaction.options.getRole('rola_czlonek', true);
    const targetChannel = interaction.options.getChannel('kanal') || interaction.channel;
    const syncChildren = interaction.options.getBoolean('synchronizuj_kategorie') ?? true;

    const preset = PRESETS[presetKey];
    if (!preset) {
      return interaction.editReply('❌ Nie znaleziono wybranego motywu uprawnień.');
    }

    // Sprawdzenie uprawnień bota
    const botMember = interaction.guild.members.me;
    if (!botMember.permissionsIn(targetChannel).has(PermissionFlagsBits.ManageRoles)) {
      return interaction.editReply(
        '❌ Bot nie ma uprawnienia **Zarządzanie uprawnieniami / rolami** na tym kanale lub jego rola jest za nisko.'
      );
    }

    const overwrites = preset.apply(interaction.guild, adminRole, memberRole);

    // Ustawienie nadpisań na wybranym kanale / kategorii
    await targetChannel.permissionOverwrites.set(overwrites);

    let syncedCount = 0;
    if (targetChannel.type === ChannelType.GuildCategory && syncChildren) {
      const children = interaction.guild.channels.cache.filter(
        (ch) => ch.parentId === targetChannel.id
      );
      for (const [, child] of children) {
        try {
          await child.lockPermissions();
          syncedCount++;
        } catch {
          // Pominięto kanał bez uprawnień do synchronizacji
        }
      }
    }

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle('✅ Zastosowano szablon uprawnień')
      .addFields(
        { name: 'Motyw', value: preset.name, inline: true },
        { name: 'Cel', value: `${targetChannel}`, inline: true },
        { name: 'Rola Admina', value: `${adminRole}`, inline: true },
        { name: 'Rola Członka', value: `${memberRole}`, inline: true },
        { name: 'Opis działania', value: preset.description, inline: false }
      )
      .setTimestamp();

    if (targetChannel.type === ChannelType.GuildCategory && syncChildren) {
      embed.addFields({
        name: 'Synchronizacja kategorii',
        value: `Zsynchronizowano kanały wewnątrz kategorii: **${syncedCount}**`,
        inline: false,
      });
    }

    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    console.error('Błąd w /szablon-uprawnien:', error);
    await interaction.editReply(
      '❌ Wystąpił błąd podczas ustawiania uprawnień. Upewnij się, że rola bota jest wyżej niż role, które ustawiasz.'
    );
  }
}

module.exports = {
  PRESETS,
  data: commandData,
  execute: handlePresetCommand,
  commandData,
  handlePresetCommand,
};