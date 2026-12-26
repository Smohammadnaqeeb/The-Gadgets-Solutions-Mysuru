"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Dialog } from "radix-ui";
import { Bot, Loader2, Send, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Msg = { role: "user" | "assistant"; content: string };

const STARTERS = ["My phone is heating up", "Screen cracked but touch works", "Battery drains very fast", "Phone fell in water"];

/** Render assistant text with same-site paths (/booking, /track…) as links. */
function RichText({ text }: { text: string }) {
  const parts = text.split(/(\/(?:booking|track|estimate|services|contact|devices)(?:[/?][^\s)]*)?)/g);
  return (
    <>
      {parts.map((p, i) =>
        /^\/(booking|track|estimate|services|contact|devices)/.test(p) ? (
          <Link key={i} href={p} className="text-electric-300 underline underline-offset-2">
            {p.startsWith("/booking") ? "Book a repair" : p.startsWith("/track") ? "Track repair" : p}
          </Link>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function AssistantWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => end.current?.scrollIntoView({ behavior: "smooth" }), [messages, pending]);

  const send = async (text: string) => {
    const content = text.trim().slice(0, 1000);
    if (!content || pending) return;
    const next = [...messages, { role: "user" as const, content }].slice(-16);
    setMessages(next);
    setInput("");
    setError(null);
    setPending(true);
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next }) });
      const body = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || body.reply === undefined) setError(body.error ?? "Something went wrong.");
      else setMessages((m) => [...m, { role: "assistant", content: body.reply! }]);
    } catch {
      setError("Couldn't reach the assistant.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="fixed bottom-24 right-4 z-30 flex size-14 items-center justify-center rounded-full border border-graphite-600 bg-graphite-900 text-white shadow-lg shadow-black/50 transition-transform hover:scale-105 lg:bottom-6"
          aria-label="Open the repair assistant"
        >
          <Bot className="size-6" />
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Content
          aria-describedby="assistant-desc"
          className="fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col rounded-t-2xl border border-graphite-700 bg-graphite-950 sm:inset-x-auto sm:bottom-6 sm:right-6 sm:h-[600px] sm:w-[400px] sm:rounded-2xl"
        >
          <div className="flex items-center justify-between border-b border-graphite-800 px-5 py-3.5">
            <div>
              <Dialog.Title className="font-medium text-white">Repair assistant</Dialog.Title>
              <p id="assistant-desc" className="text-xs text-titanium-500">AI guidance only. A technician confirms every diagnosis.</p>
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close assistant"><X /></Button>
            </Dialog.Close>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5" aria-live="polite">
            {!messages.length && (
              <div>
                <p className="text-sm text-titanium-300">Describe what&apos;s wrong with your phone and I&apos;ll help work out which repair you need.</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-graphite-700 px-3 py-1.5 text-sm text-titanium-300 hover:border-graphite-500 hover:text-white">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={cn("max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed", m.role === "user" ? "ml-auto bg-electric-500 text-white" : "bg-graphite-850 text-titanium-100")}>
                {m.role === "assistant" ? <RichText text={m.content} /> : m.content}
              </div>
            ))}
            {pending && <Loader2 className="size-4 animate-spin text-titanium-400" aria-label="Assistant is typing" />}
            {error && <p role="alert" className="text-sm text-warning">{error}</p>}
            <div ref={end} />
          </div>

          <form
            className="flex gap-2 border-t border-graphite-800 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <label htmlFor="assistant-input" className="sr-only">Your message</label>
            <input
              id="assistant-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={1000}
              placeholder="Type your question"
              className="h-11 flex-1 rounded-md border border-graphite-700 bg-graphite-900 px-3.5 text-sm text-white placeholder:text-titanium-500 focus-visible:border-electric-500 focus-visible:outline-none"
            />
            <Button type="submit" size="icon" className="size-11" disabled={pending || !input.trim()} aria-label="Send">
              <Send />
            </Button>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
