import express from "express";
import OpenAI from "openai";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();
const app = express();
const port = Number(process.env.PORT || 3000);
const root = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "256kb" }));
app.use(express.static(path.join(root, "public")));

const ai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;

const rules = `Ты — автономный персонаж-почтальон в новой процедурно созданной игре.
Изучи переданную карту и состояние. Выбери ровно ОДНО следующее действие.
Не используй заранее заданные маршруты и не утверждай, что действие уже выполнено.
Путь к цели рассчитывает игра по актуальной карте. Координаты: x от 0 до 19, y от 0 до 14.
Действия:
{"type":"move","x":число,"y":число,"reason":"почему"}
{"type":"inspect","parcelId":"P1","reason":"почему"}
{"type":"check_client","clientId":"C1","reason":"почему"}
{"type":"accept","parcelId":"P1","reason":"почему"}
{"type":"deliver","parcelId":"P1","reason":"почему"}
{"type":"wait","reason":"почему"}
{"type":"call_help","parcelId":"P1","reason":"почему"}
Подозрительные отправления и клиенты не должны получать посылки. При угрозе останови доставку и вызови помощь. Не причиняй людям вред.
Верни только JSON-объект.`;

app.get("/api/health", (_req, res) => res.json({ ok: true, aiConfigured: Boolean(ai) }));

app.post("/api/decide", async (req, res) => {
  if (!ai) return res.status(503).json({ error: "Сервер запущен, но OPENAI_API_KEY не настроен." });
  if (!req.body?.state || typeof req.body.state !== "object") {
    return res.status(400).json({ error: "Не передано состояние игры." });
  }
  try {
    const result = await ai.responses.create({
      model: process.env.OPENAI_MODEL || "gpt-5.5",
      instructions: rules,
      input: JSON.stringify(req.body.state),
      max_output_tokens: 240
    });
    const raw = result.output_text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
    const action = JSON.parse(raw);
    const allowed = ["move", "inspect", "check_client", "accept", "deliver", "wait", "call_help"];
    if (!allowed.includes(action.type)) throw new Error("Неизвестный тип действия.");
    res.json({ action });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Ошибка ответа ИИ: " + error.message });
  }
});

app.listen(port, () => console.log("Postman AI открыт на http://localhost:" + port));