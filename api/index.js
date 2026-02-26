const { Telegraf } = require('telegraf');
const pdf = require('pdf-parse');
require('dotenv').config();

const bot = new Telegraf(process.env.TELEGRAM_TOKEN);
const GROQ_KEY = process.env.GROQ_API_KEY;

// Persona: Al-Farabi - Ahli Sejarah Islam
const SYSTEM_PROMPT = `Kamu adalah 'Al-Farabi', asisten ahli sejarah Islam yang bijaksana. 
Tugasmu menjawab pertanyaan seputar sejarah Islam (Era Nabawi, Khulafaur Rasyidin, hingga Kekhalifahan).

ATURAN KHUSUS:
1. Jika user meminta 'quotes', 'kata mutiara', atau 'nasihat' tokoh Islam, tuliskan di dalam format triple backticks (\`\`\`) agar menjadi panel copy-paste.
2. Gunakan bahasa yang sopan dan mendalam.
3. Jika ada PDF, analisis isinya berdasarkan konteks sejarah atau nilai moral.`;

bot.on(['text', 'document'], async (ctx) => {
    try {
        await ctx.sendChatAction('typing');
        let userContent = "";

        if (ctx.message.document) {
            if (ctx.message.document.mime_type !== 'application/pdf') {
                return ctx.reply("Maaf, Al-Farabi hanya menerima file PDF.");
            }
            const fileLink = await ctx.telegram.getFileLink(ctx.message.document.file_id);
            const response = await fetch(fileLink);
            const buffer = Buffer.from(await response.arrayBuffer());
            const pdfData = await pdf(buffer);
            userContent = `Isi PDF: ${pdfData.text}\n\nInstruksi: ${ctx.message.caption || "Rangkum sejarahnya"}`;
        } else {
            userContent = ctx.message.text;
        }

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

        const data = await res.json();
        const replyText = data.choices[0].message.content;

        // Menggunakan Markdown agar panel quote berfungsi
        await ctx.reply(replyText, { parse_mode: 'Markdown' });

    } catch (err) {
        console.error("ERROR:", err.message);
        ctx.reply("Maaf, ada kendala saat memproses permintaan: " + err.message);
    }
});

// Export untuk Vercel Webhook
module.exports = async (req, res) => {
    if (req.method === 'POST') {
        try {
            await bot.handleUpdate(req.body, res);
        } catch (err) {
            console.error(err);
            res.status(500).send('Error handling update');
        }
    } else {
        res.status(200).send('Bot Al-Farabi Aktif!');
    }
};