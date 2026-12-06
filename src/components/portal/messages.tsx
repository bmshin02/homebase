"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeftIcon, LifeBuoyIcon, SendIcon } from "lucide-react";
import { formatDemoDate, useDemo, type Message, type Role, type Thread } from "@/lib/demo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PageHeader } from "./page-header";
import { getTab } from "./nav";

/**
 * Messages tab for both roles (issue #35): one thread per booking plus HomeBase Support.
 * Sending writes into demo state; support and the other party answer with canned replies.
 */
export function MessagesTab({ role }: { role: Role }) {
  const { selectors } = useDemo();
  const tab = getTab(role, "messages");
  const threads = selectors.threads(role);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // On phones the list and the conversation take turns; on desktop they sit side by side.
  const [showConversation, setShowConversation] = useState(false);
  const selected = threads.find((t) => t.id === selectedId) ?? threads[0];

  return (
    <>
      <PageHeader title={tab.label} description={tab.description} />
      <div className="grid overflow-hidden rounded-lg border border-border bg-card md:min-h-[520px] md:grid-cols-[280px_minmax(0,1fr)]">
        <nav aria-label="Conversations" className={cn("border-border md:block md:border-r", showConversation && "hidden")}>
          <ul>
            {threads.map((thread) => (
              <li key={thread.id}>
                <button
                  type="button"
                  aria-current={thread.id === selected?.id ? "true" : undefined}
                  onClick={() => {
                    setSelectedId(thread.id);
                    setShowConversation(true);
                  }}
                  className={cn(
                    "flex w-full flex-col gap-0.5 border-b border-border px-4 py-3 text-left transition-colors hover:bg-primary-tint/60",
                    thread.id === selected?.id && "md:bg-primary-tint",
                  )}
                >
                  <span className="flex w-full min-w-0 items-center gap-1.5 text-sm font-bold text-ink">
                    {!thread.bookingId && <LifeBuoyIcon className="size-4 shrink-0 text-primary" aria-hidden="true" />}
                    {thread.title}
                  </span>
                  <span className="block w-full truncate text-xs text-muted-foreground">
                    {thread.lastMessage ? thread.lastMessage.body : "No messages yet"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </nav>
        {selected && (
          <div className={cn("flex min-h-[460px] flex-col md:flex", !showConversation && "hidden")}>
            <Conversation role={role} thread={selected} onBack={() => setShowConversation(false)} />
          </div>
        )}
      </div>
    </>
  );
}

function Conversation({ role, thread, onBack }: { role: Role; thread: Thread; onBack(): void }) {
  const { state, actions, selectors } = useDemo();
  const messages = selectors.messages(thread.id);
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLLIElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages.length]);

  const send = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    if (state.role !== role) actions.setRole(role);
    actions.sendMessage(thread.id, draft);
    setDraft("");
  };

  const senderName = (m: Message) =>
    m.from === "support"
      ? "HomeBase Support"
      : ([state.student, state.homeowner, ...state.people].find((p) => p.id === m.senderId)?.firstName ?? (m.from === "student" ? "Student" : "Host"));

  return (
    <>
      <header className="flex items-center gap-2 border-b border-border px-4 py-3">
        <Button size="icon-sm" variant="ghost" className="-ml-2 md:hidden" onClick={onBack} aria-label="Back to conversations">
          <ArrowLeftIcon />
        </Button>
        <h2 className="truncate font-heading text-lg font-medium">{thread.title}</h2>
      </header>
      <ol className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4" aria-label="Messages">
        {messages.length === 0 && (
          <li className="m-auto text-sm text-muted-foreground">
            {thread.bookingId ? "Say hi and agree a drop-off time." : "Ask support anything about the demo booking."}
          </li>
        )}
        {messages.map((m) => {
          const mine = m.from === role;
          return (
            <li key={m.id} className={cn("flex max-w-[85%] flex-col gap-1", mine ? "self-end items-end" : "self-start items-start")}>
              <span className="text-xs text-muted-foreground">
                {mine ? "You" : senderName(m)} · {formatDemoDate(m.at)}
              </span>
              <p
                className={cn(
                  "rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap",
                  mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md bg-surface-sunk text-ink",
                )}
              >
                {m.body}
              </p>
            </li>
          );
        })}
        <li ref={endRef} aria-hidden="true" />
      </ol>
      <form onSubmit={send} className="flex gap-2 border-t border-border p-3">
        <label htmlFor={`compose-${thread.id}`} className="sr-only">
          Message
        </label>
        <input
          id={`compose-${thread.id}`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={thread.bookingId ? "Write a message" : "Ask about refunds, boxes, payouts or access"}
          autoComplete="off"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
        <Button type="submit" disabled={!draft.trim()}>
          <SendIcon data-icon="inline-start" />
          Send
        </Button>
      </form>
    </>
  );
}
