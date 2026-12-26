import { NextResponse } from "next/server";
import { z } from "zod";
import { serverEnv, integrationStatus } from "@/lib/env.server";
import { getBusinessSettings } from "@/lib/business/settings";
import { getFinderData } from "@/lib/catalog/finder-data";
import { rateLimit } from "@/lib/security/rate-limit";
import { runTool, systemPrompt, TOOL_DEFINITIONS } from "@/lib/ai/tools";
import { formatPhone } from "@/lib/validations/phone";

const bodySchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().trim().min(1).max(1000) }))
    .min(1)
    .max(16),
});

type ChatMessage =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string | null; tool_calls?: { id: string; type: "function"; function: { name: string; arguments: string } }[] }
  | { role: "tool"; tool_call_id: string; content: string };

/**
 * POST /api/assistant — AI repair assistant. The OpenAI key stays on the
 * server. Disabled (503) unless the feature flag is on AND a key is set.
 */
export async function POST(req: Request) {
  const settings = await getBusinessSettings();
  if (!settings.features.aiAssistantEnabled || !integrationStatus().ai) {
    return NextResponse.json({ error: "The repair assistant isn't available yet." }, { status: 503 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Message is empty or too long." }, { status: 400 });
  if (!(await rateLimit("assistant", 20, 600))) {
    return NextResponse.json({ error: "You're sending messages quickly. Please wait a few minutes." }, { status: 429 });
  }

  const env = serverEnv();
  const catalog = await getFinderData();
  const messages: ChatMessage[] = [
    {
      role: "system",
      content: systemPrompt({
        businessName: settings.profile.name,
        city: settings.profile.city,
        phone: settings.contact.phone ? formatPhone(settings.contact.phone) : null,
        disclaimer: settings.pricingDisclaimer,
        demoMode: settings.demoMode,
      }),
    },
    ...parsed.data.messages,
  ];

  try {
    // Up to 3 rounds of tool calls, then a final answer.
    for (let round = 0; round < 4; round++) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.OPENAI_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.OPENAI_MODEL,
          messages,
          tools: round < 3 ? TOOL_DEFINITIONS : undefined,
          temperature: 0.3,
          max_tokens: 400,
        }),
        signal: AbortSignal.timeout(20_000),
      });
      if (!res.ok) {
        console.error("[assistant] OpenAI error", res.status, (await res.text()).slice(0, 300));
        return NextResponse.json({ error: "The assistant is unavailable right now. Please try again or contact the shop." }, { status: 502 });
      }
      const data = (await res.json()) as { choices: { message: Extract<ChatMessage, { role: "assistant" }> }[] };
      const msg = data.choices[0]?.message;
      if (!msg) break;
      if (msg.tool_calls?.length) {
        messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: msg.tool_calls });
        for (const call of msg.tool_calls) {
          messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify(runTool(call.function.name, call.function.arguments, catalog)) });
        }
        continue;
      }
      return NextResponse.json({ reply: msg.content ?? "" }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json({ reply: "Sorry, I couldn't work that out. You can book an inspection at /booking or contact the shop." });
  } catch (err) {
    console.error("[assistant] failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "The assistant is unavailable right now." }, { status: 502 });
  }
}
