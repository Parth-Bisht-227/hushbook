// Ask: questions about your money, answered by Gemini in the cloud from totals computed here.
// What Gemini will see is shown while you type (people → stand-ins); sharing totals is asked once (BeforeYouAsk).
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowUp, Cloud, CloudUpload, LoaderCircle, RotateCcw, ShieldCheck, Trash2 } from "lucide-react";
import { Page } from "@/components/layout/Page";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EmptyState, linkClass } from "@/components/blocks";
import { OpenStatementButton, TrySampleButton } from "@/components/statement-picker";
import { Button } from "@/components/ui/button";
import { db } from "@/db/db";
import { ask, deleteChat, newChat, openChat, previewMask, restoreLatest, useAsk, type AskMessage } from "@/ask/session";
import { getSetting, setSetting } from "@/lib/settings";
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

/** Asked once, before the first question: what Ask sends to Gemini, and whether totals may go. */
function BeforeYouAsk({ onDone }: { onDone: (allowTotals: boolean | null) => void }) {
  return (
    <Dialog open onOpenChange={(o) => !o && onDone(null)}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[14px] bg-card sm:max-w-[480px]">
        <DialogHeader className="text-left">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-cloud-soft px-2.5 py-1 text-[13px] font-semibold text-cloud-foreground">
            <CloudUpload className="size-4" aria-hidden="true" />
            Goes to Gemini (cloud)
          </span>
          <DialogTitle className="font-display text-[22px] leading-tight">Before you ask</DialogTitle>
          <DialogDescription className="text-[15px] text-muted-foreground">
            Ask runs on Gemini in the cloud. To answer with your own figures, Gemini gets only:
          </DialogDescription>
        </DialogHeader>
        <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[15px]">
          <li className="flex gap-2.5">
            <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden="true" />
            <span>
              <b>Your question</b>, with people's names swapped for stand-ins like <mark className="sent">Person A</mark>
            </span>
          </li>
          <li className="flex gap-2.5">
            <ShieldCheck className="mt-0.5 size-[18px] shrink-0 text-primary" aria-hidden="true" />
            <span>
              <b>Totals worked out on this device</b>, like <mark className="sent">Food &amp; Dining in March: ₹5,200</mark>
            </span>
          </li>
        </ul>
        <p className="m-0 text-[14px] text-muted-foreground">
          Never your statements, entries, UPI IDs or account numbers. Everything sent is shown under each answer and in
          Privacy.
        </p>
        <DialogFooter className="gap-2 sm:justify-start">
          <Button variant="cloud" onClick={() => onDone(true)}>
            Allow and ask
          </Button>
          <Button variant="outline" onClick={() => onDone(false)}>
            Ask without my totals
          </Button>
        </DialogFooter>
        <p className="m-0 text-[13px] text-muted-foreground">Without totals, answers stay general. You can change this in Settings.</p>
      </DialogContent>
    </Dialog>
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
  }, [s.messages.length, s.busy, lastRole]);

  // the first question opens "Before you ask"; after that, questions go straight away
  const [firstQuestion, setFirstQuestion] = useState<string | null>(null);
  const send = () => {
    if (!text.trim() || s.busy) return;
    if (!getSetting("askIntroSeen") && !getSetting("allowAskTotals")) {
      setFirstQuestion(text);
      return;
    }
    void ask(text);
    setText("");
  };
  const introDone = (allowTotals: boolean | null) => {
    const q = firstQuestion;
    setFirstQuestion(null);
    if (allowTotals === null || !q) return; // closed: nothing sent, the question stays in the box
    setSetting("allowAskTotals", allowTotals);
    setSetting("askIntroSeen", true);
    void ask(q);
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
                models can't do yet. Your entries stay here: Gemini asks this device for totals, and each answer shows
                exactly what was sent. Names of people are replaced before anything leaves.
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
          {s.busy && (
            <p className="m-0 inline-flex items-center gap-2 text-[14px] text-muted-foreground">
              <LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
              {s.busy === "tools" ? "Working out the totals on this device…" : "Gemini is thinking…"}
            </p>
          )}
          <div ref={end} />
        </div>
      </div>

      {firstQuestion !== null && <BeforeYouAsk onDone={introDone} />}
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
