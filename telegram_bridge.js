/**
 * 📡 TradingView → Telegram Bridge
 * 
 * Kurulum:
 *   npm install express node-fetch
 *   node telegram_bridge.js
 *
 * Ücretsiz deploy: Railway.app veya Render.com
 */

const express = require("express");
const app = express();
app.use(express.json());
app.use(express.text()); // pipe-separated format için

// ─── AYARLAR ───────────────────────────────────────────────
const BOT_TOKEN  = "7539987258:AAHVfCtWI6h_1yP124Ux2YF4ezvrz825koY";        // @BotFather'dan al
const CHAT_ID    = "-1002554332696";          // grup/kanal ID'si
const PORT       = process.env.PORT || 3000;
const SECRET_KEY = "Umbra.!?";   // güvenlik için
// ────────────────────────────────────────────────────────────

async function sendTelegram(message) {
  const url = `https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: CHAT_ID,
      text: message,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    }),
  });
  return res.json();
}

function buildMessage(data) {
  const {
    direction = "?",
    symbol    = "?",
    interval  = "?",
    entry     = "?",
    sl        = "?",
    tp1       = "?",
    tp2       = "",
    tp3       = "",
    leverage  = "",
    note      = "",
  } = data;

  const isLong  = direction.toUpperCase() === "LONG";
  const emoji   = isLong ? "🟢" : "🔴";
  const dirText = isLong ? "LONG  📈" : "SHORT  📉";

  // Risk/Reward hesapla
  const e   = parseFloat(entry);
  const s   = parseFloat(sl);
  const t1  = parseFloat(tp1);
  let rrText = "";
  if (!isNaN(e) && !isNaN(s) && !isNaN(t1) && Math.abs(e - s) > 0) {
    const rr = Math.abs(t1 - e) / Math.abs(e - s);
    rrText = `\n⚖️ <b>Risk/Ödül:</b>  1 : ${rr.toFixed(2)}`;
  }

  // SL & TP1 yüzdesi
  let slPct = "", tp1Pct = "";
  if (!isNaN(e) && !isNaN(s) && e > 0)
    slPct  = ` (-${Math.abs((e - s) / e * 100).toFixed(2)}%)`;
  if (!isNaN(e) && !isNaN(t1) && e > 0)
    tp1Pct = ` (+${Math.abs((t1 - e) / e * 100).toFixed(2)}%)`;

  const tp2Line = tp2 && tp2 !== "0" ? `\n🎯 <b>TP2:</b>  ${tp2}` : "";
  const tp3Line = tp3 && tp3 !== "0" ? `\n🎯 <b>TP3:</b>  ${tp3}` : "";
  const levLine = leverage             ? `\n📈 <b>Kaldıraç:</b>  ${leverage}` : "";
  const noteLine= note                 ? `\n\n📝 <i>${note}</i>` : "";

  const now = new Date().toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" });

  return (
`${emoji} <b>${dirText}</b>
<b>━━━━━━━━━━━━━━━━━━━</b>
📊 <b>Sembol:</b>  ${symbol}  |  ${interval}
${levLine ? levLine + "\n" : ""}
📍 <b>Entry:</b>   <code>${entry}</code>
🛑 <b>Stop Loss:</b>  <code>${sl}</code>${slPct}

🎯 <b>TP1:</b>  <code>${tp1}</code>${tp1Pct}${tp2Line}${tp3Line}
${rrText}
<b>━━━━━━━━━━━━━━━━━━━</b>
🕐 ${now}${noteLine}
<i>📡 Sinyal by TradingView Alert</i>`
  );
}

// ─── ENDPOINT: JSON format ───────────────────────────────
app.post("/alert", async (req, res) => {
  // İsteğe bağlı güvenlik anahtarı kontrolü
  const key = req.headers["x-secret"] || req.query.key;
  if (SECRET_KEY !== "BURAYA_GIZLI_ANAHTAR" && key !== SECRET_KEY) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  let data = req.body;

  // TradingView bazen düz metin gönderir (pipe-separated)
  // Format: LONG|BTCUSDT|4H|65000|63000|68000|71000|75000|10x|Not
  if (typeof data === "string" || (data && typeof data.raw === "string")) {
    const raw = typeof data === "string" ? data : data.raw;
    const parts = raw.split("|").map(p => p.trim());
    data = {
      direction: parts[0],
      symbol:    parts[1],
      interval:  parts[2],
      entry:     parts[3],
      sl:        parts[4],
      tp1:       parts[5],
      tp2:       parts[6],
      tp3:       parts[7],
      leverage:  parts[8],
      note:      parts[9],
    };
  }

  try {
    const message = buildMessage(data);
    const result  = await sendTelegram(message);
    console.log("✅ Telegram'a gönderildi:", result.ok);
    res.json({ success: true, telegram: result });
  } catch (err) {
    console.error("❌ Hata:", err);
    res.status(500).json({ error: err.message });
  }
});

// ─── Test endpoint ───────────────────────────────────────
app.get("/test", async (req, res) => {
  const testData = {
    direction: "LONG",
    symbol:    "BTC/USDT",
    interval:  "4H",
    entry:     "65000",
    sl:        "63000",
    tp1:       "68000",
    tp2:       "71000",
    tp3:       "75000",
    leverage:  "10x",
    note:      "Destek bölgesi testi",
  };
  const message = buildMessage(testData);
  const result  = await sendTelegram(message);
  res.json({ message, telegram: result });
});

app.get("/", (_, res) => res.send("🟢 TradingView → Telegram Bridge çalışıyor"));

app.listen(PORT, () => console.log(`🚀 Bridge sunucusu port ${PORT}'da başladı`));
