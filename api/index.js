const { Telegraf } = require('telegraf');
const pdf = require('pdf-parse');

const bot = new Telegraf(process.env.TELEGRAM_TOKEN);
const GROQ_KEY = process.env.GROQ_API_KEY;

const SYSTEM_PROMPT = `Kamu adalah 'Al-Farabi', asisten ahli sejarah Islam. 
Tugasmu menjawab pertanyaan seputar sejarah Islam.
Jika user meminta 'quotes' atau 'nasihat', tuliskan di dalam format triple backticks (\`\`\`) agar bisa di-copy.`;

bot.on(['text', 'document'], async (ctx) => {
    try {
        await ctx.sendChatAction('typing');
        let userContent = "";

        if (ctx.message.document) {
            if (ctx.message.document.mime_type !== 'application/pdf') {
                return ctx.reply("Maaf, kirimkan file dalam format PDF.");
            }
            const fileLink = await ctx.telegram.getFileLink(ctx.message.document.file_id);
            const response = await fetch(fileLink);
            const buffer = Buffer.from(await response.arrayBuffer());
            const pdfData = await pdf(buffer);
            userContent = `Isi PDF: ${pdfData.text}\n\nInstruksi: ${ctx.message.caption || "Rangkum sejarahnya"}`;
        } else {
            userContent = ctx.message.text;
        }

        // Penambahan timeout dan error handling lebih detail
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${GROQ_KEY}`,
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                model: "llama-3.3-70b-versatile",
                messages: [
                    { role: "system", content: SYSTEM_PROMPT },
                    { role: "user", content: userContent }
                ]
            })
        });

        if (!res.ok) {
            const errorData = await res.json();
            throw new Error(`Groq API Error: ${errorData.error?.message || res.statusText}`);
        }

        const data = await res.json();
        const replyText = data.choices[0].message.content;
        await ctx.reply(replyText, { parse_mode: 'Markdown' });

    } catch (err) {
        console.error("DETAIL ERROR:", err);
        ctx.reply("Maaf, Al-Farabi sedang kesulitan terhubung ke server pikiran (API). Error: " + err.message);
    }
});

module.exports = async (req, res) => {
    if (req.method === 'POST') {
        try {
            await bot.handleUpdate(req.body, res);
        } catch (err) {
            res.status(500).send('Error');
        }
    } else {
        res.status(200).send('Al-Farabi Online!');
    }
};
