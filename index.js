const {
  Client,
  GatewayIntentBits,
  Collection,
  REST,
  Routes,
} = require("discord.js");
const { TOKEN, CLIENT_ID } = require("./config.json");

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.commands = new Collection();

const commandsList = [
  require("./add-channels.js"),
  require("./add-roles.js"),
  require("./delete-channels.js"),
  require("./permissions-preset.js"),
];

const slashData = [];
for (const cmd of commandsList) {
  client.commands.set(cmd.data.name, cmd);
  slashData.push(cmd.data.toJSON());
}

const rest = new REST({ version: "10" }).setToken(TOKEN);

client.once("ready", async () => {
  console.log(`🔥 Bot śmiga jako: ${client.user.tag}`);
  try {
    await rest.put(Routes.applicationCommands(CLIENT_ID), { body: slashData });
    console.log("✅ Wszystkie komendy zostały pomyślnie zarejestrowane!");
  } catch (error) {
    console.error("❌ Błąd rejestracji komend:", error);
  }
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const command = client.commands.get(interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(error);
    const msg = {
      content: "❌ Wystąpił błąd podczas wykonywania tej komendy!",
      ephemeral: true,
    };
    if (interaction.replied || interaction.deferred)
      await interaction.followUp(msg);
    else await interaction.reply(msg);
  }
});

client.login(TOKEN);
