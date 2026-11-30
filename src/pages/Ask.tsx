// Ask: questions about your money, answered by Gemini in the cloud from totals computed here.
// What Gemini will see is shown while you type (people → stand-ins); totals need one approval.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUp, Cloud, LoaderCircle, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { Page } from "@/components/layout/Page";
import { Hush } from "@/components/hush/Hush";
import { EmptyState, linkClass } from "@/components/blocks";
import { OpenStatementButton, TrySampleButton } from "@/components/statement-picker";
import { Button } from "@/components/ui/button";
import { db } from "@/db/db";
import { byteSize } from "@/ai/receipt";
import { answerApproval, ask, deleteChat, newChat, openChat, previewMask, restoreLatest, useAsk, type AskMessage, type PendingCall } from "@/ask/session";
import type { PeopleMask } from "@/ask/mask";
import { cn } from "@/lib/utils";
import { KEEP_QUESTIONS } from "@/ask/history";

// Starters that work with the data there is: month-to-month questions only once there are 2+ months.
const STARTERS_ONE_MONTH = [
  "Where does most of my money go?",
  "Which shops do I spend the most at?",
  "How much could I save in 6 months at this rate?",
  "What if I spent 20% less on food?",
];
const STARTERS_MORE = [
  "How did my latest month compare with the one before?",
  "What do I pay every month?",
  "How much could I save in 6 months at this rate?",
  "What if I spent 20% less on food?",
];

/** **bold**, "- " lists and paragraphs: all Gemini's answers need. */
function Formatted({ text }: { text: string }) {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      /^\*\*[^*]+\*\*$/.test(part) ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part.replace(/\*/g, "")}</Fragment>,
    );
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length)
      blocks.push(
        <ul key={blocks.length} className="m-0 flex list-disc flex-col gap-1 pl-5">
          {list.map((l, i) => (
            <li key={i}>{inline(l)}</li>
          ))}
        </ul>,
      );
    list = [];
  };
  for (const line of text.split("\n")) {
    const item = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) list.push(item[1]);
    else {
      flush();
      if (line.trim()) blocks.push(<p key={blocks.length} className="m-0">{inline(line)}</p>);
    }
  }
  flush();
  return <div className="flex flex-col gap-2">{blocks}</div>;
}

function SentFooter({ m }: { m: Extract<AskMessage, { role: "assistant" }> }) {
  const [open, setOpen] = useState(false);
  const results = m.sent.filter((p, i) => i > 0 && p.payload !== "Not shared").length;
  return (
    <div className="mt-2 border-t border-border pt-2 text-[13px] text-muted-foreground">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="inline-flex cursor-pointer items-center gap-1.5 text-left underline-offset-4 hover:underline"
        aria-expanded={open}
      >
        <Cloud className="size-3.5 shrink-0 text-cloud-foreground" aria-hidden="true" />
        Sent to Gemini: your question{results > 0 && ` + ${results} ${results === 1 ? "result" : "results"}`} ·{" "}
        {m.bytes.toLocaleString("en-IN")} bytes · {open ? "Hide" : "See exactly"}
      </button>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {m.sent.map((p, i) => (
            <div key={i}>
              <div className="font-semibold text-foreground">{p.label}</div>
              <pre className="m-0 mt-1 max-h-48 overflow-auto rounded-[10px] bg-muted p-2.5 font-mono text-xs whitespace-pre-wrap text-foreground">
                {p.payload}
              </pre>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Message({ m }: { m: AskMessage }) {
  if (m.role === "user")
    return (
      <div className="ml-auto max-w-[85%] rounded-[14px] rounded-br-[4px] bg-secondary px-3.5 py-2.5 text-secondary-foreground">
        {m.text}
      </div>
    );
  if (m.role === "error")
    return (
      <div role="alert" className="max-w-[90%] rounded-[14px] border border-destructive/40 bg-card px-3.5 py-2.5 text-[15px]">
        {m.text}
      </div>
    );
  return (
    <div className="max-w-[92%] rounded-[14px] rounded-bl-[4px] border border-border bg-card px-4 py-3">
      <Formatted text={m.text} />
      <SentFooter m={m} />
    </div>
  );
}

function Approval({ pending }: { pending: PendingCall[] }) {
  const [always, setAlways] = useState(false);
  const [raw, setRaw] = useState(false);
  const payload = pending.map((p) => `${p.description}\n${JSON.stringify(p.result, null, 1)}`).join("\n\n");
  return (
    <section
      aria-label="Approve what goes to Gemini"
      className="flex max-w-[92%] flex-col gap-3 rounded-[14px] border border-cloud-border bg-cloud-soft px-4 py-3.5"
    >
      <div className="flex items-center gap-2 font-semibold text-cloud-foreground">
        <Hush pose="zip" once size={40} className="shrink-0" />
        Gemini asked for these totals
      </div>
      <ul className="m-0 flex list-disc flex-col gap-1 pl-5">
        {pending.map((p, i) => (
          <li key={i}>
            <mark className="sent">{p.description}</mark>
          </li>
        ))}
      </ul>
      <p className="m-0 text-[14px] text-muted-foreground">
        Worked out on this device from your entries. Only these totals are sent; no entries, no names of people.
      </p>
      <div>
        <button type="button" className="cursor-pointer text-[14px] font-semibold underline underline-offset-4" onClick={() => setRaw(!raw)}>
          {raw ? "Hide" : "See"} exactly what will be sent ({byteSize(payload).toLocaleString("en-IN")} bytes)
        </button>
        {raw && (
          <pre className="m-0 mt-2 max-h-56 overflow-auto rounded-[10px] bg-muted p-3 font-mono text-xs whitespace-pre-wrap">{payload}</pre>
        )}
      </div>
      <label className="flex cursor-pointer items-center gap-2 text-[14px]">
        <input type="checkbox" checked={always} onChange={(e) => setAlways(e.target.checked)} className="size-4 accent-[var(--cloud)]" />
        Always send totals without asking
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => answerApproval(false)}>
          Don't send
        </Button>
        <Button variant="cloud" onClick={() => answerApproval(true, always)}>
          Send to Gemini
        </Button>
      </div>
    </section>
  );
}

/** "Gemini will see: …", with stand-ins underlined, while you type. */
function WillSee({ text, mask }: { text: string; mask: PeopleMask | null }) {
  if (!text.trim() || !mask) return null;
  const masked = mask.mask(text);
  if (masked === text) return null;
  return (
    <p className="m-0 text-[13px] text-muted-foreground">
      <ShieldCheck className="mr-1 inline size-3.5 align-[-2px] text-primary" aria-hidden="true" />
      Gemini will see:{" "}
      {masked.split(/(Person [A-Z]\b|Person \d+\b)/g).map((part, i) =>
        /^Person /.test(part) ? (
          <mark key={i} className="sent">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </p>
  );
}

/** Saved chats (this browser only): open one to read or continue it. */
function EarlierChats() {
  const chats = useLiveQuery(() => db.chats.orderBy("updatedAt").reverse().limit(12).toArray());
  if (!chats?.length) return null;
  return (
    <section className="flex flex-col gap-1 rounded-[14px] border border-border bg-card px-2 py-2 md:px-3">
      <h2 className="m-0 px-2 pt-1 pb-1 text-[14px] font-semibold text-muted-foreground">Earlier chats · saved on this device</h2>
      {chats.map((c) => (
        <div key={c.id} className="flex items-center gap-1 rounded-[10px] hover:bg-accent">
          <button type="button" onClick={() => void openChat(c.id!)} className="flex min-w-0 flex-1 cursor-pointer flex-col px-2 py-2 text-left">
            <span className="truncate font-medium">{c.title}</span>
            <span className="text-[13px] text-muted-foreground">
              {new Date(c.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · {c.messages.filter((m) => m.role === "user").length} questions
            </span>
          </button>
          <button
            type="button"
            onClick={() => void deleteChat(c.id!)}
            aria-label={`Delete the chat “${c.title}”`}
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-destructive"
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </section>
  );
}

export default function AskPage() {
  const s = useAsk();
  const count = useLiveQuery(() => db.transactions.count());
  const [text, setText] = useState("");
  const [mask, setMask] = useState<PeopleMask | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    void previewMask().then(setMask);
  }, [s.messages.length]);
  useEffect(() => {
    void restoreLatest();
  }, []);
  const monthCount = useLiveQuery(async () => new Set((await db.transactions.orderBy("date").keys()).map((d) => String(d).slice(0, 7))).size);
  const starters = (monthCount ?? 0) > 1 ? STARTERS_MORE : STARTERS_ONE_MONTH;

  // Follow the conversation to the bottom of the page, but only while you're already near the bottom
  // (scrolling up to read stays put). After layout settles, so a shrinking message box doesn't jump.
  const atBottom = useRef(true);
  useEffect(() => {
    const onScroll = () => {
      const el = document.documentElement;
      atBottom.current = window.scrollY + window.innerHeight >= el.scrollHeight - 160;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const lastRole = s.messages[s.messages.length - 1]?.role;
  useEffect(() => {
    if (!atBottom.current && lastRole !== "user") return;
    const id = requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [s.messages.length, s.pending, s.busy, lastRole]);

  const send = () => {
    if (!text.trim() || s.busy) return;
    void ask(text);
    setText("");
  };

  if (count === undefined) return <Page title="Ask" chip="cloud" />;
  if (count === 0)
    return (
      <Page title="Ask" chip="cloud">
        <EmptyState
          hush="idle"
          title="Nothing to ask about yet"
          actions={
            <>
              <OpenStatementButton />
              <TrySampleButton />
            </>
          }
        >
          Add a statement first. Then ask things like "Can I save ₹50,000 by June?"
        </EmptyState>
      </Page>
    );

  return (
    <Page
      title="Ask"
      chip="cloud"
      actions={
        s.messages.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => newChat()}>
            <RotateCcw aria-hidden="true" />
            New chat
          </Button>
        )
      }
    >
      <div className="flex flex-1 flex-col gap-3">
        {s.messages.length === 0 && (
          <section className="flex flex-col gap-3 rounded-[14px] border border-border bg-card px-4 py-4 md:px-5">
            <p className="m-0 flex items-start gap-2.5">
              <Cloud className="mt-0.5 size-[18px] shrink-0 text-cloud-foreground" aria-hidden="true" />
              <span>
                <b>Ask runs on Gemini in the cloud</b>, because answering takes several steps and tools that on-device
                models can't do yet. Your entries stay here: Gemini asks this device for totals, and you see them before
                they're sent. Names of people are replaced before anything leaves.
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              {starters.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setText(q);
                    input.current?.focus();
                  }}
                  className="cursor-pointer rounded-full border border-border bg-background px-3.5 py-1.5 text-[14px] font-medium hover:bg-accent"
                >
                  {q}
                </button>
              ))}
            </div>
          </section>
        )}
        {s.messages.length === 0 && <EarlierChats />}

        <div className="flex flex-col gap-3" aria-live="polite">
          {s.messages.map((m) => (
            <Message key={m.id} m={m} />
          ))}
          {s.pending && <Approval pending={s.pending} />}
          {s.busy && s.busy !== "waiting" && (
            <p className="m-0 inline-flex items-center gap-2 text-[14px] text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              {s.busy === "tools" ? "Working out the totals on this device…" : "Gemini is thinking…"}
            </p>
          )}
          <div ref={end} />
        </div>
      </div>

      <form
        className="sticky bottom-0 -mx-4 flex flex-col gap-1.5 border-t border-border bg-background px-4 pt-3 pb-3 md:-mx-10 md:px-10 max-md:bottom-[calc(51px+max(14px,env(safe-area-inset-bottom)))]"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {s.messages.filter((m) => m.role === "user").length >= 20 && (
          <p className="m-0 text-[13px] text-muted-foreground">
            Long chat: Gemini now remembers only your last {KEEP_QUESTIONS} questions.{" "}
            <button type="button" className={cn(linkClass, "text-[13px]")} onClick={() => newChat()}>
              Start a new chat
            </button>{" "}
            for a fresh topic.
          </p>
        )}
        <WillSee text={text} mask={mask} />
        <div className="flex items-end gap-2">
          <textarea
            ref={input}
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder="Ask about your spending…"
            aria-label="Your question"
            className="max-h-32 min-h-[42px] min-w-0 flex-1 resize-none rounded-[10px] border border-input bg-card px-3 py-2.5 text-[15px] [field-sizing:content]"
          />
          <Button type="submit" aria-label="Send" disabled={!text.trim() || !!s.busy} className={cn("size-[42px] shrink-0 px-0")}>
            <ArrowUp aria-hidden="true" />
          </Button>
        </div>
        <p className="m-0 text-[12px] text-muted-foreground">Sent to Gemini in the cloud · Spending insights, not financial advice.</p>
      </form>
    </Page>
  );
}
