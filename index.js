const {
  Client,
  Events,
  GatewayIntentBits,
  Collection,
  MessageFlags,
  REST,
  Routes,
} = require("discord.js");
const {
  TOKEN,
  CLIENT_ID,
  geminiApiKey,
  aiChannelId,
  ticketStaffRoleId,
  ticketCategoryId,
  logsChannelId,
} = require("./config.json");
const { startDashboard } = require("./dashboard/server.js");
const { createAiHandler } = require("./aiHandler.js");
const { handleTicketInteraction } = require("./ticketHandler.js");

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

startDashboard(client);
client.commands = new Collection();

const commandsList = [
  require("./add-channels.js"),
  require("./add-roles.js"),
  require("./delete-channels.js"),
  require("./delete-roles.js"),
  require("./permissions-preset.js"),
  require("./ticket-panel.js"),
  require("./log-channel.js"),
];

const slashData = [];
for (const cmd of commandsList) {
  if (!cmd?.data?.name || typeof cmd.execute !== "function") {
    throw new Error(
      "Nieprawidłowa definicja komendy (brak data.name lub execute).",
    );
  }
  client.commands.set(cmd.data.name, cmd);
  slashData.push(cmd.data.toJSON());
}

const rest = new REST({ version: "10" }).setToken(TOKEN);

client.once(Events.ClientReady, async () => {
  console.log(`🔥 Bot śmiga jako: ${client.user.tag}`);
  try {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: slashData });
    console.log("✅ Wszystkie komendy zostały pomyślnie zarejestrowane!");
  } catch (error) {
    console.error("❌ Błąd rejestracji komend:", error);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (
    interaction.isButton() ||
    interaction.isStringSelectMenu() ||
    interaction.isModalSubmit()
  ) {
    if (interaction.customId.startsWith("ticket_")) {
      await handleTicketInteraction(interaction, {
        staffRoleId: ticketStaffRoleId || null,
        ticketCategoryId: ticketCategoryId || null,
        logsChannelId: logsChannelId || null,
      });
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;
  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(error);
    const msg = {
      content: "❌ Wystąpił błąd podczas wykonywania tej komendy!",
      flags: MessageFlags.Ephemeral,
    };
    if (interaction.replied || interaction.deferred)
      await interaction.followUp(msg).catch(() => {});
    else await interaction.reply(msg).catch(() => {});
  }
});

if (geminiApiKey && aiChannelId) {
  const handleAiMessage = createAiHandler(geminiApiKey, aiChannelId);
  client.on(Events.MessageCreate, handleAiMessage);
} else {
  console.warn(
    "⚠️ Brak geminiApiKey lub aiChannelId w config.json — kanał AI wyłączony.",
  );
}

client.login(TOKEN);
