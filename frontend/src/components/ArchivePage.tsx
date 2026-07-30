import { useEffect, useState } from "react";
import {
  getApiBaseUrl,
  resolveApiUrl,
  type ContentEntry,
  type ContentKind,
} from "../content";

type ArchivePageProps = {
  kind: ContentKind;
  eyebrow: string;
  title: React.ReactNode;
};

export function ArchivePage({ kind, eyebrow, title }: ArchivePageProps) {
  const [items, setItems] = useState<ContentEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`${getApiBaseUrl()}/${kind}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Archive unavailable");
        const data = (await response.json()) as { items: ContentEntry[] };
        setItems(data.items);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError")
          return;
        setError("The archive could not be loaded. Please try again later.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [kind]);

  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleItems = normalizedQuery
    ? items.filter(
        (item) =>
          item.title.toLocaleLowerCase().includes(normalizedQuery) ||
          item.description.toLocaleLowerCase().includes(normalizedQuery),
      )
    : items;

  return (
    <section className="py-12 sm:py-20">
      <p className="mb-3 font-mono text-[11px] tracking-[.14em] text-[#ed542c]">
        {eyebrow}
      </p>
      <h1 className="max-w-3xl text-5xl leading-none font-medium tracking-[-.06em] sm:text-7xl">
        {title}
      </h1>

      {loading && (
        <p className="mt-14 font-mono text-xs text-[#68665f]">
          LOADING ARCHIVE…
        </p>
      )}
      {error && <p className="mt-14 text-sm text-[#ed542c]">{error}</p>}
      {!loading && !error && !items.length && (
        <p className="mt-14 max-w-md text-[15px] leading-[1.65] text-[#68665f]">
          No {kind} have been published here yet.
        </p>
      )}
      {!loading && !error && items.length > 0 && (
        <>
          <label className="mt-6 flex max-w-md items-center gap-3 border-b border-[#aaa79e] py-3 font-mono text-[10px] tracking-[.1em]">
            <span className="shrink-0 text-[#ed542c]">SEARCH /</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`SEARCH ${kind.toUpperCase()}`}
              className="min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-xs tracking-normal outline-none placeholder:text-[#8b8982]"
            />
          </label>
          {visibleItems.length ? (
            <div className="mt-10 grid grid-cols-1 gap-x-5 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
              {visibleItems.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block border-t border-[#aaa79e] pt-3 text-inherit no-underline"
                >
                  <div className="aspect-square overflow-hidden bg-[#d8d5cd]">
                    <img
                      src={resolveApiUrl(item.thumbnail_url)}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02] group-hover:grayscale-0"
                      onError={(event) => {
                        event.currentTarget.style.display = "none";
                      }}
                    />
                  </div>
                  <div className="mt-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <time
                        dateTime={item.publication_date}
                        className="mb-2 block font-mono text-[10px] tracking-[.08em] text-[#ed542c]"
                      >
                        {new Intl.DateTimeFormat("en", {
                          year: "numeric",
                          month: "short",
                          day: "2-digit",
                          timeZone: "UTC",
                        }).format(
                          new Date(`${item.publication_date}T00:00:00Z`),
                        )}
                      </time>
                      <h2 className="m-0 text-justify text-xl leading-tight font-medium tracking-[-.03em]">
                        {item.title}
                      </h2>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-[#ed542c]">
                      ↗
                    </span>
                  </div>
                  <p className="mt-3 text-justify text-sm leading-6 text-[#68665f]">
                    {item.description}
                  </p>
                </a>
              ))}
            </div>
          ) : (
            <p className="mt-10 text-sm text-[#68665f]">
              No {kind} match “{query}”.
            </p>
          )}
        </>
      )}
    </section>
  );
}
