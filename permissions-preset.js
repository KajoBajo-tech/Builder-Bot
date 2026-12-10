const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  MessageFlags,
  ChannelType,
} = require("discord.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("permissions-preset")
    .setDescription(
      "🎨 Ustawia presety uprawnień na kanałach lub kategorii (bez ukrywania)",
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels)
    .addStringOption((option) =>
      option
        .setName("preset")
        .setDescription("⚙️ Wybierz zestaw uprawnień")
        .setRequired(true)
        .addChoices(
          {
            name: "🔒 Tylko czytanie (zero pisania, reakcji i wątków)",
            value: "read_only",
          },
          {
            name: "📢 Ogłoszenia (bez pisania, ale z reakcjami)",
            value: "announcements",
          },
          {
            name: "💬 Tylko tekst (bez plików, linków i naklejek)",
            value: "text_only",
          },
          {
            name: "🖼️ Kanał mediów (pisanie + zdjęcia/linki, bez wątków)",
            value: "media_chat",
          },
          {
            name: "🧵 Tylko wątki (nie można pisać na głównym, tylko w wątkach)",
            value: "threads_only",
          },
          {
            name: "🔓 Pełny czat (odblokowuje pisanie, reakcje i media)",
            value: "full_chat",
          },
        ),
    )
    .addStringOption((option) =>
      option
        .setName("tryb")
        .setDescription("🎯 Kogo mają dotyczyć wybrane role?")
        .setRequired(true)
        .addChoices(
          {
            name: "✅ Tylko te role mają dostęp (reszta ma blokadę)",
            value: "only",
          },
          {
            name: "🚫 Wszystkie role oprócz tych (wybrane mają blokadę)",
            value: "except",
          },
        ),
    )
    .addRoleOption((option) =>
      option.setName("rola1").setDescription("🎭 Rola 1").setRequired(true),
    )
    .addChannelOption((option) =>
      option
        .setName("kategoria")
        .setDescription(
          "📁 Cała kategoria (zastosuje do wszystkich kanałów w niej)",
        )
        .addChannelTypes(ChannelType.GuildCategory)
        .setRequired(false),
    )
    .addChannelOption((option) =>
      option
        .setName("kanal1")
        .setDescription("📺 Kanał 1 (opcjonalnie)")
        .setRequired(false),
    )
    .addChannelOption((option) =>
      option
        .setName("kanal2")
        .setDescription("📺 Kanał 2 (opcjonalnie)")
        .setRequired(false),
    )
    .addChannelOption((option) =>
      option
        .setName("kanal3")
        .setDescription("📺 Kanał 3 (opcjonalnie)")
        .setRequired(false),
    )
    .addChannelOption((option) =>
      option
        .setName("kanal4")
        .setDescription("📺 Kanał 4 (opcjonalnie)")
        .setRequired(false),
    )
    .addChannelOption((option) =>
      option
        .setName("kanal5")
        .setDescription("📺 Kanał 5 (opcjonalnie)")
        .setRequired(false),
    )
    .addRoleOption((option) =>
      option
        .setName("rola2")
        .setDescription("🎭 Rola 2 (opcjonalnie)")
        .setRequired(false),
    )
    .addRoleOption((option) =>
      option
        .setName("rola3")
        .setDescription("🎭 Rola 3 (opcjonalnie)")
        .setRequired(false),
    )
    .addRoleOption((option) =>
      option
        .setName("rola4")
        .setDescription("🎭 Rola 4 (opcjonalnie)")
        .setRequired(false),
    )
    .addRoleOption((option) =>
      option
        .setName("rola5")
        .setDescription("🎭 Rola 5 (opcjonalnie)")
        .setRequired(false),
    ),

  async execute(interaction) {
    const preset = interaction.options.getString("preset");
    const tryb = interaction.options.getString("tryb");
    const category = interaction.options.getChannel("kategoria");

    // Zbieramy wybrane role i usuwamy duplikaty
    const rawRoles = [
      interaction.options.getRole("rola1"),
      interaction.options.getRole("rola2"),
      interaction.options.getRole("rola3"),
      interaction.options.getRole("rola4"),
      interaction.options.getRole("rola5"),
    ].filter(Boolean);

    const targetRoles = [...new Map(rawRoles.map((r) => [r.id, r])).values()];

    // Zbieramy pojedyncze kanały (jeśli ktoś wrzuci kategorię w kanal1..5, też ją obsłuży)
    const rawChannels = [
      interaction.options.getChannel("kanal1"),
      interaction.options.getChannel("kanal2"),
      interaction.options.getChannel("kanal3"),
      interaction.options.getChannel("kanal4"),
      interaction.options.getChannel("kanal5"),
    ].filter(Boolean);

    const supportedChildTypes = new Set([
      ChannelType.GuildText,
      ChannelType.GuildAnnouncement,
      ChannelType.GuildForum,
    ]);

    const resolvedChannelsMap = new Map();

    // Jeśli wybrano kategorię, pobieramy wszystkie kanały podległe z tej kategorii
    if (category) {
      const children = interaction.guild.channels.cache.filter(
        (ch) => ch.parentId === category.id && supportedChildTypes.has(ch.type),
      );
      for (const [, ch] of children) {
        resolvedChannelsMap.set(ch.id, ch);
      }
    }

    // Dodajemy pojedyncze wskazane kanały (lub rozwijamy kategorię, jeśli podano ją w polu kanału)
    for (const ch of rawChannels) {
      if (ch.type === ChannelType.GuildCategory) {
        const children = interaction.guild.channels.cache.filter(
          (child) =>
            child.parentId === ch.id && supportedChildTypes.has(child.type),
        );
        for (const [, child] of children) {
          resolvedChannelsMap.set(child.id, child);
        }
      } else if (supportedChildTypes.has(ch.type)) {
        resolvedChannelsMap.set(ch.id, ch);
      }
    }

    const targetChannels = [...resolvedChannelsMap.values()];

    if (targetChannels.length === 0) {
      return interaction.reply({
        content:
          "❌ Wybierz przynajmniej **kategorię** albo **jeden kanał** (tekstowy, ogłoszeniowy lub forum)!",
        flags: MessageFlags.Ephemeral,
      });
    }

    // Presety uprawnień (bez ViewChannel, więc widoczność kanałów zostaje nienaruszona)
    const presetPermissions = {
      read_only: [
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads,
        PermissionFlagsBits.CreatePublicThreads,
        PermissionFlagsBits.CreatePrivateThreads,
        PermissionFlagsBits.AddReactions,
      ],
      announcements: [
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads,
        PermissionFlagsBits.CreatePublicThreads,
        PermissionFlagsBits.CreatePrivateThreads,
      ],
      text_only: [
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.UseExternalStickers,
      ],
      media_chat: [
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
        PermissionFlagsBits.AddReactions,
      ],
      threads_only: [PermissionFlagsBits.SendMessages],
      full_chat: [
        PermissionFlagsBits.SendMessages,
        PermissionFlagsBits.SendMessagesInThreads,
        PermissionFlagsBits.AddReactions,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    };

    const permsList = presetPermissions[preset];
    const allowObj = {};
    const denyObj = {};

    for (const perm of permsList) {
      allowObj[perm] = true;
      denyObj[perm] = false;
    }

    if (preset === "threads_only") {
      allowObj[PermissionFlagsBits.SendMessagesInThreads] = true;
      allowObj[PermissionFlagsBits.CreatePublicThreads] = true;
    }

    try {
      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      const everyoneRole = interaction.guild.roles.everyone;
      let updatedCount = 0;

      for (const channel of targetChannels) {
        if (tryb === "only") {
          await channel.permissionOverwrites.edit(everyoneRole, denyObj);
          for (const role of targetRoles) {
            await channel.permissionOverwrites.edit(role, allowObj);
          }
        } else {
          await channel.permissionOverwrites.edit(everyoneRole, allowObj);
          for (const role of targetRoles) {
            await channel.permissionOverwrites.edit(role, denyObj);
          }
        }
        updatedCount++;
      }

      const roleList = targetRoles.map((r) => `<@&${r.id}>`).join(", ");
      const channelList = targetChannels.map((c) => `<#${c.id}>`).join(", ");
      const modeText =
        tryb === "only"
          ? "✅ **Tylko te role** mają dostęp"
          : "🚫 **Wszystkie role oprócz tych** mają dostęp";

      await interaction.editReply({
        content:
          `🎉 **Gotowe!** Zaktualizowano uprawnienia na **${updatedCount}** kanałach *(żaden nie został ukryty)*.\n\n` +
          `• **Kategoria:** ${category ? `\`${category.name}\`` : "brak"}\n` +
          `• **Kanały:** ${channelList}\n` +
          `• **Tryb:** ${modeText}\n` +
          `• **Role (${targetRoles.length}):** ${roleList}`,
      });
    } catch (error) {
      console.error(error);
      await interaction.editReply({
        content:
          "❌ Błąd podczas zmiany uprawnień. Upewnij się, że rola **Camo** ma uprawnienie **Manage Channels** i stoi wyżej niż edytowane role!",
      });
    }
  },
};
