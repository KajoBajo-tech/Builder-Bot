const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
} = require("discord.js");
const {
  createTicketPanelEmbed,
  createTicketPanelRow,
} = require("./ticketHandler.js");

module.exports = {
  data: new SlashCommandBuilder()
    .setName("ticket-panel")
    .setDescription("Wysyła panel do otwierania ticketów")
    .addChannelOption((opt) =>
      opt
        .setName("kanal")
        .setDescription("Kanał, na którym ma pojawić się panel (domyślnie obecny)")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

  async execute(interaction) {
    const targetChannel =
      interaction.options.getChannel("kanal") || interaction.channel;

    if (!targetChannel || targetChannel.type !== ChannelType.GuildText) {
      return interaction.reply({
        content: "❌ Wybierz poprawny kanał tekstowy.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await targetChannel.send({
      embeds: [createTicketPanelEmbed(interaction.guild)],
      components: [createTicketPanelRow()],
    });

    return interaction.reply({
      content: `✅ Wysłano panel ticketów na ${targetChannel}.`,
      flags: MessageFlags.Ephemeral,
    });
  },
};