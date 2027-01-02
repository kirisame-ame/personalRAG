import { useEffect, useRef, useState, type MouseEvent } from "react";
import { AdminPage } from "./pages/AdminPage";
import { ChatPage } from "./pages/ChatPage";
import { PaperPage } from "./pages/PaperPage";
import { ResearchPage } from "./pages/ResearchPage";
import { WritingsPage } from "./pages/WritingsPage";
import { findPaper } from "./papers";

type Page = "chat" | "research" | "writings" | "admin";

const pages = [
  { id: "chat", label: "Chat" },
  { id: "research", label: "Research" },
  { id: "writings", label: "Writings" },
] as const;

function readPath() {
  const path = window.location.pathname.replace(/\/$/, "");
  const canonicalPath =
    path === "/papers"
      ? "/research"
      : path === "/publications"
        ? "/writings"
        : path || "/";
  if (canonicalPath !== path && path) {
    window.history.replaceState({}, "", canonicalPath);
  }
  return canonicalPath;
}

function pageFromPath(path: string): Page {
  if (path === "/admin") return "admin";
  if (path === "/research" || path.startsWith("/research/")) return "research";
  if (path === "/writings") return "writings";
  return "chat";
}

function pathForPage(page: Page) {
  return page === "chat" ? "/" : `/${page}`;
}

function App() {
  const [path, setPath] = useState(readPath);
  const page = pageFromPath(path);
  const paper = findPaper(path);
  const isPaperRoute = path.startsWith("/research/");
  const [chatOpened, setChatOpened] = useState(page === "chat");
  const [query, setQuery] = useState("");
  const queryRef = useRef<HTMLTextAreaElement>(null);
  const focusQuery = useRef(false);

  useEffect(() => {
    const handlePopState = () => {
      const nextPath = readPath();
      setPath(nextPath);
      if (pageFromPath(nextPath) === "chat") setChatOpened(true);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    document.title = paper
      ? `${paper.title} | William's Archive`
      : "William's Archive";
    if (!paper || !window.location.hash) window.scrollTo(0, 0);
    if (page === "chat" && focusQuery.current) {
      queryRef.current?.focus();
      focusQuery.current = false;
    }
  }, [path, page, paper]);

  const navigate = (nextPath: string) => {
    if (window.location.pathname !== nextPath)
      window.history.pushState({}, "", nextPath);
    if (pageFromPath(nextPath) === "chat") setChatOpened(true);
    setPath(nextPath);
  };

  const followPage = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    event.preventDefault();
    navigate(event.currentTarget.pathname);
  };

  const inquire = (title: string) => {
    setQuery(`Summarize the methodology and findings of “${title}”.`);
    focusQuery.current = true;
    navigate("/");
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
            onClick={followPage}
            aria-label="Archive home"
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
            <span>Archive</span>
          </a>
          <nav className="archive-nav" aria-label="Primary">
            {pages.map(({ id, label }) => (
              <a
                key={id}
                href={pathForPage(id)}
                aria-current={page === id ? "page" : undefined}
                onClick={followPage}
              >
                {label}
              </a>
            ))}
          </nav>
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
        {page === "research" &&
          (isPaperRoute ? (
            <PaperPage paper={paper} onBack={followPage} onInquire={inquire} />
          ) : (
            <ResearchPage onInquire={inquire} onOpenPaper={followPage} />
          ))}
        {page === "writings" && <WritingsPage />}
        {page === "admin" && <AdminPage />}
      </main>

      <footer className="archive-footer">
        <div className="footer-inner">
          <span>© 2027 William Andrian</span>
          <span className="footer-site">ARCHIVE.KIRISAME.JP.NET</span>
          <div className="footer-actions">
            <a
              href="/admin"
              className="admin-link"
              aria-label="Open admin dashboard"
              title="Admin"
              onClick={followPage}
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
