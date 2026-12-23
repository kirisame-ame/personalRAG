import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Modal } from "../components/Modal";
import { readApiError } from "../content";

type Message = { role: "user" | "assistant"; content: string };
type ThreadSession = { id: string; token: string };

const initialMessages: Message[] = [
  { role: "assistant", content: "Ask a question about me!" },
];
const chatStorageKey = "personal-rag-chat-messages";
const threadStorageKey = "personal-rag-thread";

function ensureBaseGreeting(messages: Message[]): Message[] {
  const greeting = initialMessages[0];
  const hasGreetingFirst =
    messages[0]?.role === greeting.role &&
    messages[0]?.content === greeting.content;

  return hasGreetingFirst ? messages : [greeting, ...messages];
}

function readThreadSession(): ThreadSession | null {
  try {
    const raw = localStorage.getItem(threadStorageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ThreadSession>;
    if (typeof parsed.id === "string" && typeof parsed.token === "string") {
      return { id: parsed.id, token: parsed.token };
    }
  } catch {
    // Ignore corrupt storage and start a new thread.
  }
  return null;
}

export function ChatPage() {
  const apiBaseUrl = (
    import.meta.env.VITE_API_BASE_URL || "/api"
  ).replace(/\/$/, "");
  const apiEndpoint = `${apiBaseUrl}/query`;

  const [thread, setThread] = useState<ThreadSession | null>(readThreadSession);
  const threadRef = useRef<ThreadSession | null>(thread);
  const threadRequestRef = useRef<Promise<ThreadSession> | null>(null);
  const hasSentRef = useRef(false);
  const historyGenerationRef = useRef(0);

  const [query, setQuery] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showClearConfirmation, setShowClearConfirmation] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<Message[]>(() => {
    const saved = localStorage.getItem(chatStorageKey);
    if (!saved) return initialMessages;

    try {
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) return initialMessages;

      const validMessages = parsed.filter((message): message is Message =>
        Boolean(
          message &&
          typeof message === "object" &&
          ((message as Message).role === "user" ||
            (message as Message).role === "assistant") &&
          typeof (message as Message).content === "string",
        ),
      );
      const nonEmptyMessages = validMessages.filter(
        (message) => message.content.trim().length > 0,
      );

      return nonEmptyMessages.length > 0
        ? ensureBaseGreeting(nonEmptyMessages)
        : initialMessages;
    } catch {
      return initialMessages;
    }
  });

  useEffect(() => {
    // Persist only once a response settles, not on every streamed token.
    if (isLoading) return;
    localStorage.setItem(chatStorageKey, JSON.stringify(messages));
  }, [messages, isLoading]);

  useEffect(() => {
    const container = chatScrollRef.current;
    if (!container) return;

    container.scrollTop = container.scrollHeight;
  }, [messages]);

  const ensureThread = useCallback(async (): Promise<ThreadSession> => {
    if (threadRef.current) return threadRef.current;
    if (threadRequestRef.current) return threadRequestRef.current;

    const pending = (async () => {
      const response = await fetch(`${apiBaseUrl}/query/thread`, {
        method: "POST",
      });
      if (!response.ok) throw new Error(await readApiError(response));
      const data = (await response.json()) as {
        thread_id: string;
        token: string;
      };
      const session: ThreadSession = { id: data.thread_id, token: data.token };
      localStorage.setItem(threadStorageKey, JSON.stringify(session));
      threadRef.current = session;
      setThread(session);
      return session;
    })().finally(() => {
      threadRequestRef.current = null;
    });

    threadRequestRef.current = pending;
    return pending;
  }, [apiBaseUrl]);

  const resetThread = useCallback(() => {
    // Drop an expired/invalid thread token so the next request starts a new one.
    threadRef.current = null;
    threadRequestRef.current = null;
    localStorage.removeItem(threadStorageKey);
    setThread(null);
  }, []);

  const clearChat = async () => {
    const session = threadRef.current;
    if (session) {
      try {
        const response = await fetch(`${apiBaseUrl}/delete`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Thread-Token": session.token,
          },
          body: JSON.stringify({ thread_id: session.id }),
        });
        if (response.status === 403) {
          resetThread();
        } else if (!response.ok) {
          throw new Error(await readApiError(response));
        }
      } catch (error) {
        console.error("Failed to clear server memory:", error);
        return;
      }
    }
    historyGenerationRef.current += 1;
    localStorage.removeItem(chatStorageKey);
    setMessages(initialMessages);
    setShowClearConfirmation(false);
  };

  const canSend = useMemo(
    () => query.trim().length > 0 && !isLoading,
    [query, isLoading],
  );

  useEffect(() => {
    const current = thread;
    if (!current) return;
    let active = true;

    const generation = historyGenerationRef.current;
    const loadHistory = async () => {
      try {
        const response = await fetch(
          `${apiBaseUrl}/query/history/${current.id}`,
          { headers: { "X-Thread-Token": current.token } },
        );
        if (response.status === 403) {
          if (active) resetThread();
          return;
        }
        if (!response.ok) return;

        const data: unknown = await response.json();
        const rawMessages =
          data && typeof data === "object" && "messages" in data
            ? (data as { messages: unknown }).messages
            : null;
        if (!Array.isArray(rawMessages)) return;

        const serverMessages = rawMessages
          .filter(
            (message): message is Message =>
              Boolean(
                message &&
                typeof message === "object" &&
                ((message as Message).role === "user" ||
                  (message as Message).role === "assistant") &&
                typeof (message as Message).content === "string",
              ),
          )
          .filter((message) => message.content.trim().length > 0);

        if (
          serverMessages.length > 0 &&
          active &&
          !hasSentRef.current &&
          generation === historyGenerationRef.current
        ) {
          setMessages(ensureBaseGreeting(serverMessages));
        }
      } catch {
        // Keep localStorage history if the server history is unavailable.
      }
    };

    void loadHistory();
    return () => {
      active = false;
    };
  }, [apiBaseUrl, thread, resetThread]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed || isLoading) return;
    hasSentRef.current = true;
    historyGenerationRef.current += 1;
    setIsLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: "user", content: trimmed },
      { role: "assistant", content: "Thinking..." },
    ]);
    setQuery("");

    const appendAnswer = (text: string) => {
      if (!text) return;
      setMessages((prev) => {
        const next = [...prev];
        const lastIndex = next.length - 1;
        const current = next[lastIndex].content;
        next[lastIndex] = {
          ...next[lastIndex],
          content: current === "Thinking..." ? text : current + text,
        };
        return next;
      });
    };

    const replaceAnswer = (text: string) => {
      setMessages((prev) => {
        const next = [...prev];
        const lastIndex = next.length - 1;
        next[lastIndex] = { ...next[lastIndex], content: text };
        return next;
      });
    };

    try {
      const send = (session: ThreadSession) =>
        fetch(apiEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Thread-Token": session.token,
          },
          body: JSON.stringify({ query: trimmed, thread_id: session.id }),
        });

      let session = await ensureThread();
      let response = await send(session);
      if (response.status === 403) {
        // Token expired or invalid: rotate to a fresh thread and retry once.
        resetThread();
        session = await ensureThread();
        response = await send(session);
      }

      if (!response.ok) {
        throw new Error(await readApiError(response));
      }

      if (!response.body) {
        throw new Error("The server did not return a streaming response.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      const errorMarker = "__RAG_STREAM_ERROR__:";
      const doneMarker = "__RAG_STREAM_DONE__";
      // Hold back enough characters that a marker split across chunks is
      // never emitted as answer text.
      const holdback = Math.max(errorMarker.length, doneMarker.length) - 1;
      let pending = "";
      let streamCompleted = false;
      let streamFailed = false;

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        pending += decoder.decode(value, { stream: true });

        if (pending.includes(errorMarker)) {
          streamFailed = true;
          replaceAnswer(
            "The model is currently busy. Please try again in a moment.",
          );
          await reader.cancel();
          break;
        }

        const doneIndex = pending.indexOf(doneMarker);
        if (doneIndex !== -1) {
          appendAnswer(pending.slice(0, doneIndex));
          streamCompleted = true;
          break;
        }

        if (pending.length > holdback) {
          const safe = pending.slice(0, pending.length - holdback);
          pending = pending.slice(-holdback);
          appendAnswer(safe);
        }
      }

      if (!streamFailed && !streamCompleted) {
        pending += decoder.decode();
        appendAnswer(pending);
        throw new Error(
          "The response stream ended unexpectedly. Please try again.",
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Network error, try again.";
      replaceAnswer(message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleQueryKeyDown = (
    event: React.KeyboardEvent<HTMLTextAreaElement>,
  ) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (canSend) event.currentTarget.form?.requestSubmit();
    }
  };

  return (
    <section
      className="relative my-3 flex min-h-0 flex-1 flex-col border border-[#aaa79e] bg-[rgba(246,244,239,.7)]"
      aria-label="Chat archive"
    >
      <div className="flex h-9 items-center justify-between border-b border-[#c3c0b7] px-4 font-mono text-[10px] tracking-[.08em] text-[#77756f]">
        <span>LIVE QUERY</span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowClearConfirmation(true)}
            disabled={isLoading}
            className="cursor-pointer border-0 bg-transparent p-0 font-mono text-[10px] tracking-[.08em] text-[#ed542c] disabled:cursor-not-allowed disabled:opacity-40"
          >
            CLEAR CHAT
          </button>
          <span>{Math.floor((messages.length - 1) / 2)} EXCHANGES</span>
        </div>
      </div>
      <Modal
        open={showClearConfirmation}
        title="CLEAR CHAT?"
        confirmLabel="CLEAR CHAT"
        onConfirm={clearChat}
        onCancel={() => setShowClearConfirmation(false)}
      >
        <p className="m-0">
          This will remove your saved conversation from all browsers.
        </p>
      </Modal>
      <div
        ref={chatScrollRef}
        className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-6 sm:px-8"
      >
        {messages.map((message, index) => (
          <div
            key={`${message.role}-${index}`}
            className="mb-6 flex min-w-0 flex-col gap-1 border-t border-[#c3c0b7] pt-3 sm:flex-row sm:gap-[18px]"
          >
            <span
              className={`shrink-0 font-mono text-[14px] ${message.role === "assistant" ? "text-[#ed542c]" : "text-[#1c59fd]"} sm:basis-[74px] sm:pt-1 sm:text-[12px]`}
            >
              {message.role === "assistant" ? "AI" : "YOU"}
            </span>
            <div
              className={`max-w-full min-w-0 text-[15px] leading-[1.6] break-words ${message.role === "user" ? "font-mono text-[13px]" : ""}`}
            >
              {message.role === "assistant" &&
              message.content === "Thinking..." ? (
                <span className="inline-flex items-baseline" role="status">
                  Thinking
                  <span className="ml-1 inline-flex" aria-hidden="true">
                    {[0, 1, 2].map((index) => (
                      <span
                        key={index}
                        className="thinking-dot"
                        style={{ animationDelay: `${index * 160}ms` }}
                      >
                        .
                      </span>
                    ))}
                  </span>
                </span>
              ) : message.role === "assistant" ? (
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: (props) => (
                      <a
                        {...props}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="cursor-pointer text-[#ed542c] underline decoration-1 underline-offset-2 transition-opacity hover:opacity-70"
                      />
                    ),
                  }}
                >
                  {message.content}
                </ReactMarkdown>
              ) : (
                <p className="m-0">{message.content}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      <form
        onSubmit={handleSubmit}
        className="flex min-h-[68px] shrink-0 border-t border-[#aaa79e]"
      >
        <label className="sr-only" htmlFor="query">
          Enter your query
        </label>
        <textarea
          id="query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleQueryKeyDown}
          placeholder="Type a question about the archive..."
          rows={1}
          className="min-w-0 flex-1 resize-none border-0 bg-transparent px-4 py-5 font-mono text-[13px] text-[#151515] outline-none placeholder:text-[#929087]"
        />
        <button
          type="submit"
          disabled={!canSend}
          className="cursor-pointer border-0 border-l border-[#aaa79e] bg-[#151515] px-5 font-mono text-[11px] text-[#eeece6] transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-35 sm:px-8"
        >
          {isLoading ? "WORKING" : "SEND ↗"}
        </button>
      </form>
    </section>
  );
}
