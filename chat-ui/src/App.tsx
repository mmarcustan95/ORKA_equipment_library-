import { useEffect, useMemo, useState } from "react"
import { StreamingText } from "@/components/streaming-text"
import Markdown from "react-markdown"
import { ArrowUpIcon, PaperclipIcon } from "lucide-react"

import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from "@/components/ui/input-group"
import { Message, MessageAvatar, MessageContent, MessageFooter } from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"

// Mirrors SourceReference in main/models.py
type Source = { source_type: "entry" | "document"; equipment_system: string; phase?: string }
type Msg = { id: number; role: "user" | "assistant" | "error"; text: string; sources?: Source[]; animate?: boolean }

const GREETING: Msg = {
  id: 0,
  role: "assistant",
  text: "Hi! I'm the ORKA AI Assistant. Ask me anything about pharmaceutical equipment commissioning and qualification. I'll search our knowledge base first, then fall back to general knowledge if needed.",
}

let nextId = 1

export default function App() {
  const [messages, setMessages] = useState<Msg[]>([GREETING])
  const [input, setInput] = useState("")
  const [pending, setPending] = useState(false)

  async function send() {
    const query = input.trim()
    if (!query || pending) return
    setInput("")
    setPending(true)
    setMessages((m) => [...m, { id: nextId++, role: "user", text: query }])
    try {
      const res = await fetch("/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      })
      if (!res.ok) throw new Error(`Server error ${res.status}`)
      const data = await res.json()
      setMessages((m) => [...m, { id: nextId++, role: "assistant", text: data.answer, sources: data.sources, animate: true }])
    } catch (err) {
      console.error(err)
      setMessages((m) => [
        ...m,
        { id: nextId++, role: "error", text: "Failed to reach the AI. Check that the server is running." },
      ])
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="flex h-screen flex-col">
      <div className="h-0.5 bg-primary" />
      <header className="flex items-center justify-between border-b px-6 py-3">
        <a href="/" className="flex items-baseline gap-2">
          <strong className="text-lg tracking-wide">ORKA</strong>
          <span className="text-xs text-muted-foreground">Consulting Partners</span>
        </a>
        <a href="/library" className="rounded-md border px-3 py-1.5 text-sm hover:bg-muted">
          Knowledge Library
        </a>
      </header>

      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col px-4">
        <div className="py-5">
          <h1 className="text-xl font-semibold">AI Assistant</h1>
          <p className="text-sm text-muted-foreground">
            Ask about equipment validation, C&amp;Q procedures, or past lessons learned.
          </p>
        </div>

        <MessageScrollerProvider autoScroll>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport>
              <MessageScrollerContent className="pb-6">
                {messages.map((m) => (
                  <MessageScrollerItem key={m.id} messageId={String(m.id)} scrollAnchor={m.role === "user"}>
                    <ChatMessage msg={m} />
                  </MessageScrollerItem>
                ))}
                {pending && (
                  <MessageScrollerItem messageId="pending">
                    <Message>
                      <MessageAvatar className="size-8 self-start text-xs font-semibold text-primary group-has-data-[slot=message-footer]/message:translate-y-0">AI</MessageAvatar>
                      <MessageContent>
                        <Bubble variant="ghost">
                          <BubbleContent className="animate-pulse text-muted-foreground">Thinking{"…"}</BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>

        <form
          className="pb-4 pt-2"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <InputGroup className="bg-card">
            <InputGroupTextarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault()
                  send()
                }
              }}
              placeholder="Ask about equipment validation, C&Q issues, procedures..."
              className="max-h-36 min-h-12"
            />
            <InputGroupAddon align="block-end">
              <InputGroupButton
                size="icon-xs"
                aria-label="Attach document"
                onClick={() => (window.location.href = "/library#document-upload")}
              >
                <PaperclipIcon />
              </InputGroupButton>
              <InputGroupText className="text-xs">Knowledge base first {"·"} Shift+Enter for new line</InputGroupText>
              <InputGroupButton
                type="submit"
                variant="default"
                size="icon-xs"
                className="ml-auto rounded-full"
                disabled={pending || !input.trim()}
                aria-label="Send message"
              >
                <ArrowUpIcon />
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </form>
      </main>
    </div>
  )
}

// /chat returns the whole answer at once, so reveal it word by word, then swap to rendered Markdown.
// ponytail: client-side reveal; drive `count` from a real token stream if /chat starts streaming.
function AnimatedAnswer({ text }: { text: string }) {
  const segments = useMemo(() => [{ text }], [text])
  const total = useMemo(() => text.split(" ").length, [text])
  const [count, setCount] = useState(0)

  useEffect(() => {
    const step = Math.max(1, Math.ceil(total / 100)) // caps the reveal at ~3s for long answers
    const timer = setInterval(() => setCount((c) => Math.min(total, c + step)), 30)
    return () => clearInterval(timer)
  }, [total])

  if (count >= total) return <Markdown>{text}</Markdown>
  return <StreamingText segments={segments} count={count} streaming className="min-h-0 max-w-none whitespace-pre-wrap" />
}

function ChatMessage({ msg }: { msg: Msg }) {
  if (msg.role === "user") {
    return (
      <Message align="end">
        <MessageContent>
          <Bubble variant="muted" align="end">
            <BubbleContent className="whitespace-pre-wrap">{msg.text}</BubbleContent>
          </Bubble>
        </MessageContent>
      </Message>
    )
  }
  const isError = msg.role === "error"
  return (
    <Message>
      <MessageAvatar className="size-8 self-start text-xs font-semibold text-primary group-has-data-[slot=message-footer]/message:translate-y-0">{isError ? "!" : "AI"}</MessageAvatar>
      <MessageContent>
        <Bubble variant={isError ? "destructive" : "ghost"}>
          <BubbleContent className="prose-chat">
            {msg.animate ? <AnimatedAnswer text={msg.text} /> : <Markdown>{msg.text}</Markdown>}
          </BubbleContent>
        </Bubble>
        {msg.sources && msg.sources.length > 0 && (
          <MessageFooter className="px-0">
            <details className="w-full">
              <summary className="cursor-pointer select-none">Sources ({msg.sources.length})</summary>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {msg.sources.map((s, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-normal text-foreground"
                  >
                    <span className={`size-1.5 rounded-full ${s.source_type === "entry" ? "bg-primary" : "bg-emerald-500"}`} />
                    {s.equipment_system}
                    {s.phase && <span className="text-muted-foreground">{"·"} {s.phase}</span>}
                  </span>
                ))}
              </div>
            </details>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  )
}
