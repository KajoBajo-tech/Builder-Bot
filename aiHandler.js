const { GoogleGenAI } = require("@google/genai");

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
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const text = response.text || "Nie udało się wygenerować odpowiedzi.";
      for (let i = 0; i < text.length; i += 2000) {
        await message.reply(text.slice(i, i + 2000));
      }
    } catch (error) {
      console.error("❌ Błąd Gemini:", error);
      await message.reply("Coś poszło nie tak przy połączeniu z AI.");
    }
  };
}

module.exports = { createAiHandler };
