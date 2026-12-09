const { GoogleGenAI } = require("@google/genai");
const { EmbedBuilder } = require("discord.js");

const GREEN_COLOR = 0x57f287;
const ERROR_COLOR = 0xed4245;

const VIBE_INSTRUCTION = `
Odpowiadaj po polsku w super luzackim, żywiołowym i czułym tonie, łącząc entuzjazm ("No to zajebiście! Co tam w końcu ruszyło? xD o/") z ciepłą troską i słodkim luzem ("aawww, szkoda :c co tam u ciebie, kotku? <3").
Bądź naturalny, bezpośredni i gadatliwy jak ziomek/bliska osoba na czacie, dopasowując reakcję do tego, czy ktoś pisze o czymś fajnym, czy ma gorszy dzień.
Nie używaj sztywnego tonu asystenta ani nudnych wstępów.
WAŻNE: Nie używaj w ogóle zwykłych emoji Unicode (żadnych 👍, 😭, 🥀, 🚀, 🔥 itp.). Używaj WYŁĄCZNIE emotek ze zwykłych znaków, takich jak: <3, :3, :c, xD, ^_^, o/, UwU, owo, ;), :-P, :D, T_T, =w=.
`;

function createAiHandler(apiKey, aiChannelId) {
  const ai = new GoogleGenAI({ apiKey });

  return async function handleAiMessage(message) {
    if (message.author.bot) return;
    if (message.channelId !== aiChannelId) return;

    const prompt = message.content.trim();
    if (!prompt) return;

    try {
      await message.channel.sendTyping();

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: prompt,
        config: {
          systemInstruction: VIBE_INSTRUCTION,
        },
      });

      const text = response.text || "aawww, coś się przycięło :c napisz jeszcze raz, kotku <3";
      const botAvatar = message.client.user?.displayAvatarURL({ dynamic: true }) || null;
      const userAvatar = message.author.displayAvatarURL({ dynamic: true }) || null;

      for (let i = 0; i < text.length; i += 4096) {
        const chunk = text.slice(i, i + 4096);
        const embed = new EmbedBuilder()
          .setColor(GREEN_COLOR)
          .setAuthor({
            name: "Gemini AI • Czat :3",
            iconURL: botAvatar,
          })
          .setThumbnail(botAvatar)
          .setDescription(chunk)
          .setFooter({
            text: `Dla ${message.author.tag} <3`,
            iconURL: userAvatar,
          });

        if (i === 0) {
          await message.reply({ embeds: [embed] });
        } else {
          await message.channel.send({ embeds: [embed] });
        }
      }
    } catch (error) {
      console.error("❌ Błąd Gemini:", error);
      const errorEmbed = new EmbedBuilder()
        .setColor(ERROR_COLOR)
        .setAuthor({ name: "Gemini AI • Błąd :c" })
        .setDescription("aawww, coś poszło nie tak przy połączeniu z AI :c spróbuj jeszcze raz, kotku <3")
        .setFooter({ text: `Dla ${message.author.tag}` });

      await message.reply({ embeds: [errorEmbed] }).catch(() => {});
    }
  };
}

module.exports = { createAiHandler };