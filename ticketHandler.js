const fs = require("fs");
const path = require("path");
const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
} = require("discord.js");

const CONFIG_PATH = path.join(__dirname, "config.json");
const TICKET_COLOR = 0x57f287;
const EDIT_COLOR = 0xfee75c;
const CLOSE_COLOR = 0xed4245;
const LOG_COLOR = 0x5865f2;

const TOPICS = [
  {
    label: "Pomoc techniczna",
    value: "Pomoc techniczna",
    description: "Pytania i problemy z działaniem",
  },
  {
    label: "Współpraca",
    value: "Współpraca",
    description: "Oferty, projekty i partnerstwa",
  },
  {
    label: "Zgłoszenie",
    value: "Zgłoszenie",
    description: "Zgłoszenie użytkownika, błędu lub naruszenia",
  },
  {
    label: "Inne",
    value: "Inne",
    description: "Pozostałe sprawy do administracji",
  },
];

function getRuntimeConfig(options = {}) {
  let fileConfig = {};
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      fileConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    }
  } catch {}

  return {
    staffRoleId: options.staffRoleId || fileConfig.ticketStaffRoleId || null,
    ticketCategoryId:
      options.ticketCategoryId || fileConfig.ticketCategoryId || null,
    logsChannelId: options.logsChannelId || fileConfig.logsChannelId || null,
  };
}

function sanitizeChannelName(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "")
      .slice(0, 18) || "user"
  );
}

function parseTicketMeta(topic = "") {
  const ownerMatch = topic.match(/ticket_owner:(\d+)/);
  const topicMatch = topic.match(/ticket_topic:([^|]+)/);
  return {
    ownerId: ownerMatch ? ownerMatch[1] : null,
    topic: topicMatch ? topicMatch[1].trim() : "Brak tematu",
  };
}

function buildTopicString(ownerId, topicName) {
  return `ticket_owner:${ownerId} | ticket_topic:${topicName}`;
}

function canManageTicket(interaction, staffRoleId) {
  if (!interaction.member) return false;
  if (
    interaction.member.permissions?.has(PermissionFlagsBits.ManageChannels) ||
    interaction.member.permissions?.has(PermissionFlagsBits.ManageGuild)
  ) {
    return true;
  }
  if (staffRoleId && interaction.member.roles?.cache?.has(staffRoleId)) {
    return true;
  }
  return false;
}

async function sendLog(guild, logsChannelId, embed) {
  if (!logsChannelId || !guild) return;
  const channel =
    guild.channels.cache.get(logsChannelId) ||
    (await guild.channels.fetch(logsChannelId).catch(() => null));

  if (channel && channel.isTextBased()) {
    await channel.send({ embeds: [embed] }).catch((err) => {
      console.error("❌ Błąd wysyłania logu:", err);
    });
  }
}

function createTicketPanelEmbed(guild) {
  return new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setTitle("🎫 Centrum Pomocy • Ticket")
    .setDescription(
      "Wybierz **temat zgłoszenia** z listy poniżej, aby utworzyć prywatny kanał dla siebie i administracji.",
    )
    .addFields(
      TOPICS.map((t) => ({
        name: `• ${t.label}`,
        value: t.description,
        inline: true,
      })),
    )
    .setThumbnail(guild?.iconURL({ dynamic: true }) || null)
    .setFooter({ text: "System Ticketów" });
}

function createTicketPanelComponents() {
  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId("ticket_select_topic")
    .setPlaceholder("Wybierz temat zgłoszenia...")
    .addOptions(
      TOPICS.map((t) => ({
        label: t.label,
        description: t.description,
        value: t.value,
      })),
    );

  return [new ActionRowBuilder().addComponents(selectMenu)];
}

function createTicketControlsRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ticket_edit_topic")
      .setLabel("Edytuj temat")
      .setStyle(ButtonStyle.Secondary)
      .setEmoji("✏️"),
    new ButtonBuilder()
      .setCustomId("ticket_close")
      .setLabel("Zamknij ticket")
      .setStyle(ButtonStyle.Danger)
      .setEmoji("🔒"),
  );
}

function createWelcomeEmbed(user, topicName) {
  return new EmbedBuilder()
    .setColor(TICKET_COLOR)
    .setTitle("📩 Nowe zgłoszenie")
    .setDescription(
      `Cześć ${user}! Twój prywatny ticket jest gotowy.\nOpisz szczegółowo sprawę, a administracja niedługo się odezwie.`,
    )
    .addFields({ name: "🏷️ Temat", value: `**${topicName}**`, inline: true })
    .setThumbnail(user.displayAvatarURL({ dynamic: true }) || null)
    .setFooter({ text: `Zgłoszenie utworzone przez ${user.tag}` });
}

async function handleTicketInteraction(interaction, options = {}) {
  const { staffRoleId, ticketCategoryId, logsChannelId } =
    getRuntimeConfig(options);

  // 1. Wybór tematu z listy -> otwarcie ticketa
  if (
    interaction.isStringSelectMenu() &&
    interaction.customId === "ticket_select_topic"
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const guild = interaction.guild;
    if (!guild) {
      return interaction.editReply("❌ Ta akcja działa tylko na serwerze.");
    }

    const selectedTopic = interaction.values[0] || "Inne";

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
        topic: buildTopicString(interaction.user.id, selectedTopic),
        permissionOverwrites,
      };

      if (ticketCategoryId) {
        channelOptions.parent = ticketCategoryId;
      }

      const ticketChannel = await guild.channels.create(channelOptions);

      const pingContent = staffRoleId
        ? `${interaction.user} <@&${staffRoleId}>`
        : `${interaction.user}`;

      await ticketChannel.send({
        content: pingContent,
        embeds: [createWelcomeEmbed(interaction.user, selectedTopic)],
        components: [createTicketControlsRow()],
      });

      const logEmbed = new EmbedBuilder()
        .setColor(LOG_COLOR)
        .setTitle("🆕 Utworzono nowe zgłoszenie")
        .addFields(
          {
            name: "👤 Autor",
            value: `${interaction.user} (\`${interaction.user.tag}\`)`,
            inline: true,
          },
          {
            name: "📁 Kanał",
            value: `${ticketChannel} (\`#${ticketChannel.name}\`)`,
            inline: true,
          },
          { name: "🏷️ Temat", value: `**${selectedTopic}**`, inline: true },
        )
        .setThumbnail(
          interaction.user.displayAvatarURL({ dynamic: true }) || null,
        )
        .setFooter({ text: `ID autora: ${interaction.user.id}` });

      await sendLog(guild, logsChannelId, logEmbed);

      return interaction.editReply(
        `✅ Utworzono ticket (**${selectedTopic}**): ${ticketChannel}`,
      );
    } catch (error) {
      console.error("❌ Błąd tworzenia ticketa:", error);
      return interaction.editReply(
        "❌ Nie udało się utworzyć ticketa. Sprawdź uprawnienia bota (**Zarządzanie kanałami**).",
      );
    }
  }

  // 2. Przycisk Edytuj temat -> otwiera modal dla administracji
  if (interaction.isButton() && interaction.customId === "ticket_edit_topic") {
    if (!canManageTicket(interaction, staffRoleId)) {
      return interaction.reply({
        content:
          "❌ Tylko administracja / obsługa ticketów może edytować temat zgłoszenia.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const meta = parseTicketMeta(interaction.channel?.topic || "");

    const modal = new ModalBuilder()
      .setCustomId("ticket_edit_topic_modal")
      .setTitle("Edytuj temat zgłoszenia");

    const topicInput = new TextInputBuilder()
      .setCustomId("new_topic_input")
      .setLabel("Nowy temat zgłoszenia")
      .setStyle(TextInputStyle.Short)
      .setValue(meta.topic)
      .setMinLength(2)
      .setMaxLength(100)
      .setRequired(true);

    modal.addComponents(new ActionRowBuilder().addComponents(topicInput));
    return interaction.showModal(modal);
  }

  // 3. Zatwierdzenie modala zmiany tematu
  if (
    interaction.isModalSubmit() &&
    interaction.customId === "ticket_edit_topic_modal"
  ) {
    if (!canManageTicket(interaction, staffRoleId)) {
      return interaction.reply({
        content: "❌ Brak uprawnień do zmiany tematu zgłoszenia.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const channel = interaction.channel;
    const meta = parseTicketMeta(channel?.topic || "");
    if (!channel || !meta.ownerId) {
      return interaction.reply({
        content: "❌ To nie jest poprawny kanał zgłoszenia.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const newTopic = interaction.fields
      .getTextInputValue("new_topic_input")
      .trim();
    const oldTopic = meta.topic;

    await channel
      .setTopic(buildTopicString(meta.ownerId, newTopic))
      .catch(() => {});

    const ownerUser =
      interaction.guild.members.cache.get(meta.ownerId)?.user ||
      interaction.user;

    // Aktualizacja głównego embeda powitalnego w tickecie, jeśli istnieje
    const messages = await channel.messages
      .fetch({ limit: 15 })
      .catch(() => null);
    const starterMessage = messages?.find(
      (m) => m.author.id === interaction.client.user.id && m.embeds.length > 0,
    );

    if (starterMessage) {
      await starterMessage
        .edit({
          embeds: [createWelcomeEmbed(ownerUser, newTopic)],
          components: [createTicketControlsRow()],
        })
        .catch(() => {});
    }

    const editNotice = new EmbedBuilder()
      .setColor(EDIT_COLOR)
      .setDescription(
        `✏️ Administracja (**${interaction.user.tag}**) zmieniła temat zgłoszenia z **${oldTopic}** na **${newTopic}**.`,
      );

    await channel.send({ embeds: [editNotice] });

    const logEmbed = new EmbedBuilder()
      .setColor(EDIT_COLOR)
      .setTitle("✏️ Zmieniono temat zgłoszenia")
      .addFields(
        {
          name: "🛠️ Edytował",
          value: `${interaction.user} (\`${interaction.user.tag}\`)`,
          inline: true,
        },
        { name: "📁 Kanał", value: `\`#${channel.name}\``, inline: true },
        { name: "🏷️ Poprzedni temat", value: `**${oldTopic}**`, inline: false },
        { name: "🆕 Nowy temat", value: `**${newTopic}**`, inline: false },
      )
      .setFooter({ text: `ID kanału: ${channel.id}` });

    await sendLog(interaction.guild, logsChannelId, logEmbed);

    return interaction.reply({
      content: `✅ Zaktualizowano temat na: **${newTopic}**.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  // 4. Przycisk Zamknij ticket
  if (interaction.isButton() && interaction.customId === "ticket_close") {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const channel = interaction.channel;
    const meta = parseTicketMeta(channel?.topic || "");
    if (!channel || !meta.ownerId) {
      return interaction.editReply("❌ To nie wygląda na kanał ticketa.");
    }

    const closeEmbed = new EmbedBuilder()
      .setColor(CLOSE_COLOR)
      .setTitle("🔒 Zamykanie ticketa")
      .setDescription("Kanał zostanie usunięty za **3 sekundy**...")
      .setFooter({ text: `Zamknięty przez ${interaction.user.tag}` });

    await channel.send({ embeds: [closeEmbed] }).catch(() => {});
    await interaction.editReply("🗑️ Zamykam ticket...").catch(() => {});

    const logEmbed = new EmbedBuilder()
      .setColor(CLOSE_COLOR)
      .setTitle("🔒 Zamknięto zgłoszenie")
      .addFields(
        {
          name: "👤 Zamknął",
          value: `${interaction.user} (\`${interaction.user.tag}\`)`,
          inline: true,
        },
        { name: "🆔 Właściciel", value: `<@${meta.ownerId}>`, inline: true },
        { name: "📁 Kanał", value: `\`#${channel.name}\``, inline: true },
        { name: "🏷️ Temat", value: `**${meta.topic}**`, inline: false },
      )
      .setFooter({ text: `ID kanału: ${channel.id}` });

    await sendLog(interaction.guild, logsChannelId, logEmbed);

    setTimeout(() => {
      channel.delete().catch((err) => {
        console.error("❌ Błąd usuwania ticketa:", err);
      });
    }, 3000);
  }
}

module.exports = {
  createTicketPanelEmbed,
  createTicketPanelComponents,
  handleTicketInteraction,
};
