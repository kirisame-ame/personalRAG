import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Modal } from "../components/Modal";
import { readApiError } from "../content";

type Message = { role: "user" | "assistant"; content: string };
type ThreadSession = { id: string; token: string };

const initialMessages: Message[] = [
  {
    role: "assistant",
    content:
      "Ask about William Andrian’s published research, including graph theory and Premier League passing networks, or explore his technical writings.",
  },
];
const chatStorageKey = "personal-rag-chat-messages";
const threadStorageKey = "personal-rag-thread";

function ensureBaseGreeting(messages: Message[]): Message[] {
  const greeting = initialMessages[0];
  const first = messages[0];
  if (first?.role === "assistant") {
    if (first.content === greeting.content) return messages;
    if (first.content === "Ask a question about me!") {
      return [greeting, ...messages.slice(1)];
    }
  }
  return [greeting, ...messages];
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

type ChatPageProps = {
  visible: boolean;
  query: string;
  onQueryChange: (query: string) => void;
  queryRef: RefObject<HTMLTextAreaElement | null>;
};

export function ChatPage({
  visible,
  query,
  onQueryChange,
  queryRef,
}: ChatPageProps) {
  const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "/api").replace(
    /\/$/,
    "",
  );
  const apiEndpoint = `${apiBaseUrl}/query`;

  const [thread, setThread] = useState<ThreadSession | null>(readThreadSession);
  const threadRef = useRef<ThreadSession | null>(thread);
  const threadRequestRef = useRef<Promise<ThreadSession> | null>(null);
  const hasSentRef = useRef(false);
  const historyGenerationRef = useRef(0);

  const [isLoading, setIsLoading] = useState(false);
  const [showClearConfirmation, setShowClearConfirmation] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(chatStorageKey);
      if (!saved) return initialMessages;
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
    if (!visible || !container) return;

    container.scrollTop = container.scrollHeight;
  }, [messages, visible]);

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
          .filter((message): message is Message =>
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
    onQueryChange("");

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
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (canSend) event.currentTarget.form?.requestSubmit();
    }
  };

  const exchanges = Math.floor((messages.length - 1) / 2) - Number(isLoading);

  return (
    <div className="chat-view" hidden={!visible}>
      <section className="folio-sheet" aria-label="Chat archive">
        <div className="folio-bar">
          <div className="folio-name">
            <span className="gold-diamond" aria-hidden="true" />
            <span>Folio 001</span>
            <span className="folio-description">// Live archive query</span>
          </div>
          <div className="folio-controls">
            <span>
              {exchanges} {exchanges === 1 ? "exchange" : "exchanges"}
            </span>
            <button
              type="button"
              onClick={() => setShowClearConfirmation(true)}
              disabled={isLoading}
              aria-label="Clear chat"
            >
              Clear
            </button>
          </div>
        </div>
        <Modal
          open={showClearConfirmation}
          title="CLEAR CHAT?"
          confirmLabel="CLEAR CHAT"
          onConfirm={clearChat}
          onCancel={() => setShowClearConfirmation(false)}
        >
          <p>
            This will delete your saved conversation and clear the archive’s
            memory of it.
          </p>
        </Modal>
        <div
          ref={chatScrollRef}
          className="chat-stream"
          aria-label="Conversation"
        >
          {messages.map((message, index) => (
            <div key={`${message.role}-${index}`} className="ledger-entry">
              <span className="ledger-role" data-role={message.role}>
                {message.role === "assistant" ? "Archive" : "Inquiry"}
              </span>
              <div className="ledger-content">
                {message.role === "assistant" &&
                message.content === "Thinking..." ? (
                  <span className="inline-flex items-baseline" role="status">
                    Thinking
                    <span className="ml-1 inline-flex" aria-hidden="true">
                      {[0, 1, 2].map((dot) => (
                        <span
                          key={dot}
                          className="thinking-dot"
                          style={{ animationDelay: `${dot * 160}ms` }}
                        >
                          .
                        </span>
                      ))}
                    </span>
                  </span>
                ) : message.role === "assistant" ? (
                  <div className="answer-markdown">
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      components={{
                        a: (props) => (
                          <a
                            {...props}
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        ),
                        table: (props) => (
                          <div className="answer-table">
                            <table {...props} />
                          </div>
                        ),
                      }}
                    >
                      {message.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap">{message.content}</p>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="celestial-rule" aria-hidden="true">
          <span className="gold-diamond" />
        </div>
        <form className="query-form" onSubmit={handleSubmit}>
          <label className="query-field">
            <span className="sr-only">Enter your query</span>
            <span className="query-prompt" aria-hidden="true">
              &gt;_
            </span>
            <textarea
              ref={queryRef}
              id="query"
              value={query}
              onChange={(event) => onQueryChange(event.target.value)}
              onKeyDown={handleQueryKeyDown}
              placeholder="Ask the archive…"
              rows={1}
            />
          </label>
          <button
            type="submit"
            className="archive-frame transmit-button"
            disabled={!canSend}
          >
            {isLoading ? (
              "Working"
            ) : (
              <>
                Transmit <span className="diagonal-arrow" aria-hidden="true" />
              </>
            )}
          </button>
        </form>
      </section>
      <div className="chat-colophon">
        <span>Personal RAG · Indexed papers &amp; writings</span>
        <span>Press Enter to transmit</span>
      </div>
    </div>
  );
}
