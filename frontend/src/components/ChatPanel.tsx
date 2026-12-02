"use client";

import { useState } from "react";

import {
  CATEGORY_ICONS,
  Check,
  CircleNotch,
  PaperPlaneTilt,
  Plus,
  Sparkle,
  WarningCircle,
} from "@/components/Icons";
import {
  ArchitectureModel,
  COMPONENT_CATEGORY_META,
  ChatHistoryItem,
  ChatResponse,
  ChatSuggestionPatch,
} from "@/types/architecture";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  suggestion?: ChatSuggestionPatch | null;
  applied?: boolean;
}

interface ChatPanelProps {
  model: ArchitectureModel;
  onApplySuggestion: (suggestion: ChatSuggestionPatch) => void;
}

const QUICK_PROMPTS = [
  "Suggest a cache or queue to improve scalability",
  "Add an authentication or rate-limiting layer",
  "What are the main single points of failure?",
];

export function ChatPanel({ model, onApplySuggestion }: ChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: "user",
      content: trimmed,
    };

    const historyPayload: ChatHistoryItem[] = messages.slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          architecture: {
            architecture_name: model.architecture_name,
            components: model.components,
            connections: model.connections,
          },
          history: historyPayload,
        }),
      });

      const payload = (await response.json()) as ChatResponse;
      if (!response.ok || !payload.success || !payload.reply) {
        throw new Error(
          payload.error || `Chat request failed with status ${response.status}.`
        );
      }

      const assistantMsg: ChatMessage = {
        id: `msg_${Date.now()}_a`,
        role: "assistant",
        content: payload.reply,
        suggestion: payload.suggestion ?? null,
        applied: false,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to get AI response."
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleApply = (msgId: string, suggestion: ChatSuggestionPatch) => {
    onApplySuggestion(suggestion);
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, applied: true } : m))
    );
  };

  const componentNamesById = new Map(
    model.components.map((c) => [c.id, c.name])
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-canvas-white">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.length === 0 ? (
          <div className="space-y-3">
            <div className="rounded-[10px] border border-ash bg-muted-alt p-3">
              <div className="flex items-center gap-1.5 text-[13px] font-medium text-charcoal">
                <Sparkle className="h-4 w-4 text-electric-blue" weight="duotone" />
                Ask about or extend your architecture
              </div>
              <p className="mt-1 text-[12px] leading-relaxed text-steel">
                Ask for bottlenecks, missing layers, or tell DevMap to suggest a
                component — you can add proposed nodes &amp; edges with one click.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-fog">
                Try asking
              </div>
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendMessage(prompt)}
                  className="block w-full rounded-[7px] border border-ash bg-canvas-white px-3 py-2 text-left text-[12px] text-charcoal transition-colors hover:bg-paper-mist"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="space-y-2">
              <div
                className={`rounded-[10px] px-3 py-2 text-[13px] leading-relaxed ${
                  msg.role === "user"
                    ? "ml-6 bg-midnight-ink text-canvas-white"
                    : "mr-2 border border-ash bg-muted-alt text-charcoal"
                }`}
              >
                {msg.content}
              </div>

              {msg.suggestion &&
                (msg.suggestion.add_components.length > 0 ||
                  msg.suggestion.add_connections.length > 0) && (
                  <div className="mr-2 rounded-[10px] border border-ash bg-canvas-white p-3">
                    <div className="text-[12px] font-semibold text-charcoal">
                      {msg.suggestion.summary}
                    </div>

                    {msg.suggestion.add_components.length > 0 && (
                      <div className="mt-2 space-y-1.5">
                        {msg.suggestion.add_components.map((comp) => {
                          const meta = COMPONENT_CATEGORY_META[comp.type];
                          const Icon = CATEGORY_ICONS[comp.type];
                          return (
                            <div
                              key={comp.id}
                              className="flex items-center justify-between gap-2 rounded-[6px] border border-ash bg-paper-mist/70 px-2 py-1.5"
                            >
                              <div className="min-w-0">
                                <div className="truncate text-[12px] font-medium text-charcoal">
                                  + {comp.name}
                                </div>
                                {comp.technology && (
                                  <div className="truncate font-mono text-[10px] text-fog">
                                    {comp.technology}
                                  </div>
                                )}
                              </div>
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[10px] font-medium ${meta.pillBgClass} ${meta.pillTextClass}`}
                              >
                                <Icon className="h-3 w-3" weight="duotone" />
                                {meta.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.suggestion.add_connections.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {msg.suggestion.add_connections.map((conn) => {
                          const srcName =
                            componentNamesById.get(conn.source) ||
                            msg.suggestion?.add_components.find(
                              (c) => c.id === conn.source
                            )?.name ||
                            conn.source;
                          const tgtName =
                            componentNamesById.get(conn.target) ||
                            msg.suggestion?.add_components.find(
                              (c) => c.id === conn.target
                            )?.name ||
                            conn.target;
                          return (
                            <div
                              key={conn.id}
                              className="truncate font-mono text-[11px] text-steel"
                            >
                              {srcName} → {tgtName} ({conn.relationship})
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={msg.applied}
                      onClick={() => handleApply(msg.id, msg.suggestion!)}
                      className={`mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-[7px] px-3 py-1.5 text-[12px] font-medium transition-colors ${
                        msg.applied
                          ? "border border-ash bg-soft-mint text-vivid-green"
                          : "bg-primary-action-fill text-canvas-white hover:opacity-90"
                      }`}
                    >
                      {msg.applied ? (
                        <>
                          <Check className="h-3.5 w-3.5" weight="bold" />
                          Added to Graph
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" weight="bold" />
                          Add to Graph
                        </>
                      )}
                    </button>
                  </div>
                )}
            </div>
          ))
        )}

        {isSending && (
          <div className="mr-2 flex items-center gap-2 rounded-[10px] border border-ash bg-paper-mist px-3 py-2 text-[12px] text-steel">
            <CircleNotch className="h-3.5 w-3.5 animate-spin text-electric-blue" />
            Thinking about your architecture...
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-[8px] border border-tangerine/40 bg-[#fff7ed] px-3 py-2 text-[12px] text-charcoal">
            <WarningCircle className="mt-0.5 h-4 w-4 shrink-0 text-tangerine" weight="duotone" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="border-t border-ash p-3"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask or say 'add Redis cache'..."
            disabled={isSending}
            className="min-w-0 flex-1 rounded-[6px] border border-charcoal bg-canvas-white px-2.5 py-1.5 text-[13px] text-charcoal focus:border-electric-blue focus:outline-none disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={!input.trim() || isSending}
            aria-label="Send chat message"
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[7px] bg-primary-action-fill text-canvas-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <PaperPlaneTilt className="h-4 w-4" weight="fill" />
          </button>
        </div>
      </form>
    </div>
  );
}
