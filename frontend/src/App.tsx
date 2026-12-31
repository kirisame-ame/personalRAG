import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AdminPage } from "./pages/AdminPage";
import { ChatPage } from "./pages/ChatPage";
import { ResearchPage } from "./pages/ResearchPage";
import { WritingsPage } from "./pages/WritingsPage";

type Page = "chat" | "research" | "writings" | "admin";
type Paper = "chart" | "wash";

const pages = [
  { id: "chat", label: "Chat" },
  { id: "research", label: "Research" },
  { id: "writings", label: "Writings" },
] as const;

const paperStorageKey = "personal-rag-paper";

function readPaper(): Paper {
  try {
    return localStorage.getItem(paperStorageKey) === "wash" ? "wash" : "chart";
  } catch {
    return "chart";
  }
}

function pageFromPath(): Page {
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/admin") return "admin";
  if (path === "/research") return "research";
  if (path === "/papers") {
    window.history.replaceState({}, "", "/research");
    return "research";
  }
  if (path === "/writings") return "writings";
  if (path === "/publications") {
    window.history.replaceState({}, "", "/writings");
    return "writings";
  }
  return "chat";
}

function pathForPage(page: Page) {
  return page === "chat" ? "/" : `/${page}`;
}

function App() {
  const [page, setPage] = useState<Page>(pageFromPath);
  const [chatOpened, setChatOpened] = useState(page === "chat");
  const [paper, setPaper] = useState<Paper>(readPaper);
  const [query, setQuery] = useState("");
  const queryRef = useRef<HTMLTextAreaElement>(null);
  const focusQuery = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      const nextPage = pageFromPath();
      setPage(nextPage);
      if (nextPage === "chat") setChatOpened(true);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.paper = paper;
    try {
      localStorage.setItem(paperStorageKey, paper);
    } catch {
      // The paper finish still applies when storage is unavailable.
    }
  }, [paper]);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (page === "chat" && focusQuery.current) {
      queryRef.current?.focus();
      focusQuery.current = false;
    }
  }, [page]);

  const navigate = (nextPage: Page) => {
    const path = pathForPage(nextPage);
    if (window.location.pathname !== path)
      window.history.pushState({}, "", path);
    if (nextPage === "chat") setChatOpened(true);
    setPage(nextPage);
  };

  const followPage = (event: MouseEvent<HTMLAnchorElement>, nextPage: Page) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    navigate(nextPage);
  };

  const inquire = (title: string) => {
    setQuery(`Summarize the methodology and findings of “${title}”.`);
    focusQuery.current = true;
    navigate("chat");
  };

  return (
    <div className="app-shell">
      <div className="paper-grain" aria-hidden="true" />
      <div className="celestial-background" aria-hidden="true" />

      <header className="archive-header">
        <div className="header-inner">
          <a
            className="archive-brand"
            href="/"
            onClick={(event) => followPage(event, "chat")}
            aria-label="William Andrian Archive home"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
            >
              <circle
                cx="8"
                cy="8"
                r="6.2"
                stroke="currentColor"
                strokeWidth="1.1"
              />
              <path d="M8 3.2 12.8 8 8 12.8 3.2 8Z" stroke="var(--gold)" />
              <circle cx="8" cy="8" r="1.4" fill="currentColor" />
            </svg>
            <span>
              W. Andrian <b>/</b> Archive
            </span>
          </a>
          <nav className="archive-nav" aria-label="Primary">
            {pages.map(({ id, label }) => (
              <a
                key={id}
                href={pathForPage(id)}
                aria-current={page === id ? "page" : undefined}
                onClick={(event) => followPage(event, id)}
              >
                {label}
              </a>
            ))}
          </nav>
          <div
            className="paper-selector"
            role="group"
            aria-label="Parchment finish"
          >
            {(["chart", "wash"] as const).map((finish) => (
              <button
                key={finish}
                type="button"
                aria-pressed={paper === finish}
                onClick={() => setPaper(finish)}
              >
                {finish}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main
        className={`archive-main ${page === "chat" ? "archive-main-chat" : ""}`}
      >
        {chatOpened && (
          <ChatPage
            visible={page === "chat"}
            query={query}
            onQueryChange={setQuery}
            queryRef={queryRef}
          />
        )}
        {page === "research" && <ResearchPage onInquire={inquire} />}
        {page === "writings" && <WritingsPage />}
        {page === "admin" && <AdminPage />}
      </main>

      <footer className="archive-footer">
        <div className="footer-inner">
          <span>© 2026 William Andrian</span>
          <span className="footer-site">ARCHIVE.KIRISAME.JP.NET</span>
          <div className="footer-actions">
            <a
              href="/admin"
              className="admin-link"
              aria-label="Open admin dashboard"
              title="Admin"
              onClick={(event) => followPage(event, "admin")}
            >
              ⚙
            </a>
            <button
              type="button"
              onClick={() =>
                window.scrollTo({
                  top: 0,
                  behavior: window.matchMedia(
                    "(prefers-reduced-motion: reduce)",
                  ).matches
                    ? "instant"
                    : "smooth",
                })
              }
            >
              ↑ Top
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default App;
