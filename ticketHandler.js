const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require("discord.js");

const TICKET_COLOR = 0x57f287;
const CLOSE_COLOR = 0xed4245;

function sanitizeChannelName(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "")
      .slice(0, 20) || "user"
  );
}

function createTicketPanelEmbed(guild) {
  return new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setTitle("🎫 Centrum Pomocy • Ticket")
    .setDescription(
      "Kliknij przycisk poniżej, aby otworzyć prywatny ticket. Opisz tam swój temat, a ekipa odezwie się najszybciej jak to możliwe.",
    )
    .setThumbnail(guild?.iconURL({ dynamic: true }) || null)
    .setFooter({ text: "System Ticketów" });
}

function createTicketPanelRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_open")
      .setLabel("Otwórz ticket")
      .setStyle(ButtonStyle.Success)
      .setEmoji("🎫"),
  );
}

function createCloseTicketRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("Zamknij ticket")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔒"),
  );
}

async function handleTicketButton(interaction, options = {}) {
  const { staffRoleId = null, ticketCategoryId = null } = options;

  if (interaction.customId === "ticket_open") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const guild = interaction.guild;
    if (!guild) {
      return interaction.editReply("❌ Ta akcja działa tylko na serwerze.");
    }

    const existingChannel = guild.channels.cache.find(
      (ch) =>
        ch.type === ChannelType.GuildText &&
        ch.topic &&
        ch.topic.includes(`ticket_owner:${interaction.user.id}`),
    );

    if (existingChannel) {
      return interaction.editReply(
        `Masz już otwarty ticket: ${existingChannel}`,
      );
    }

    const cleanUser = sanitizeChannelName(interaction.user.username);
    const shortId = interaction.user.id.slice(-4);
    const channelName = `ticket-${cleanUser}-${shortId}`;

    const permissionOverwrites = [
      {
        id: guild.roles.everyone.id,
        deny: [PermissionFlagsBits.ViewChannel],
      },
      {
        id: interaction.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      },
      {
        id: interaction.client.user.id,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.ReadMessageHistory,
        ],
      },
    ];

    if (staffRoleId) {
      permissionOverwrites.push({
        id: staffRoleId,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.ReadMessageHistory,
          PermissionFlagsBits.AttachFiles,
        ],
      });
    }

    try {
      const channelOptions = {
        name: channelName,
        type: ChannelType.GuildText,
        topic: `Ticket użytkownika ${interaction.user.tag} | ticket_owner:${interaction.user.id}`,
        permissionOverwrites,
      };

      if (ticketCategoryId) {
        channelOptions.parent = ticketCategoryId;
      }

      const ticketChannel = await guild.channels.create(channelOptions);

      const welcomeEmbed = new EmbedBuilder()
        .setColor(TICKET_COLOR)
        .setTitle("📩 Nowy ticket")
        .setDescription(
          `Cześć ${interaction.user}! Twój prywatny kanał jest gotowy.\nNapisz tutaj, w czym możemy pomóc.`,
        )
        .setThumbnail(
          interaction.user.displayAvatarURL({ dynamic: true }) || null,
        )
        .setFooter({ text: `Otwarty przez ${interaction.user.tag}` });

      const pingContent = staffRoleId
        ? `${interaction.user} <@&${staffRoleId}>`
        : `${interaction.user}`;

      await ticketChannel.send({
        content: pingContent,
        embeds: [welcomeEmbed],
        components: [createCloseTicketRow()],
      });

      return interaction.editReply(`✅ Utworzono ticket: ${ticketChannel}`);
    } catch (error) {
      console.error("❌ Błąd tworzenia ticketa:", error);
      return interaction.editReply(
        "❌ Nie udało się utworzyć ticketa. Sprawdź, czy bot ma uprawnienie **Zarządzanie kanałami**.",
      );
    }
  }

  if (interaction.customId === "ticket_close") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channel = interaction.channel;
    if (
      !channel ||
      !channel.topic ||
      !channel.topic.includes("ticket_owner:")
    ) {
      return interaction.editReply("❌ To nie wygląda na kanał ticketa.");
    }

    const closeEmbed = new EmbedBuilder()
      .setColor(CLOSE_COLOR)
      .setTitle("🔒 Zamykanie ticketa")
      .setDescription("Kanał zostanie usunięty za **3 sekundy**...")
      .setFooter({ text: `Zamknięty przez ${interaction.user.tag}` });

    await channel.send({ embeds: [closeEmbed] }).catch(() => {});
    await interaction.editReply("🗑️ Zamykam ticket...").catch(() => {});

    setTimeout(() => {
      channel.delete().catch((err) => {
        console.error("❌ Błąd usuwania ticketa:", err);
      });
    }, 3000);
  }
}

module.exports = {
  createTicketPanelEmbed,
  createTicketPanelRow,
  handleTicketButton,
};
