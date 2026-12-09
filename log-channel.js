const fs = require("fs");
const path = require("path");
const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  EmbedBuilder,
  MessageFlags,
} = require("discord.js");

const CONFIG_PATH = path.join(__dirname, "config.json");

function saveLogChannelId(channelId) {
  let currentConfig = {};
  if (fs.existsSync(CONFIG_PATH)) {
    currentConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
  }
  currentConfig.logsChannelId = channelId;
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(currentConfig, null, 2), "utf8");
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName("log-channel")
    .setDescription("Ustawia kanał, na który trafiają logi zgłoszeń i serwera")
    .addChannelOption((opt) =>
      opt
        .setName("kanal")
        .setDescription("Wybierz kanał tekstowy na logi")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

  async execute(interaction) {
    const channel = interaction.options.getChannel("kanal");

    try {
      saveLogChannelId(channel.id);

      const embed = new EmbedBuilder()
        .setColor(0x57f287)
        .setTitle("📜 Ustawiono kanał logów")
        .setDescription(
          `Wszystkie logi zgłoszeń będą teraz wysyłane na ${channel}.`,
        )
        .setFooter({ text: `Ustawione przez ${interaction.user.tag}` });

      return interaction.reply({
        embeds: [embed],
        flags: MessageFlags.Ephemeral,
      });
    } catch (error) {
      console.error("❌ Błąd zapisu kanału logów:", error);
      return interaction.reply({
        content: "❌ Nie udało się zapisać kanału logów w `config.json`.",
        flags: MessageFlags.Ephemeral,
      });
    }
  },
};
