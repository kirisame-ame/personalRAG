import { useEffect, useState } from "react";
import {
  getCachedContentEntries,
  getContentEntries,
  resolveApiUrl,
  type ContentEntry,
} from "../content";

type ArchivePageProps =
  | { kind: "research"; onInquire: (title: string) => void }
  | { kind: "writings" };

const publicationDate = new Intl.DateTimeFormat("en", {
  year: "numeric",
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});

function EntryDate({ date }: { date: string }) {
  return (
    <time dateTime={date}>
      {publicationDate.format(new Date(`${date}T00:00:00Z`))}
    </time>
  );
}

function ResearchEntry({
  item,
  onInquire,
}: {
  item: ContentEntry;
  onInquire: (title: string) => void;
}) {
  return (
    <article className="archive-frame research-card">
      <div className="research-figure" aria-hidden="true">
        {item.thumbnail_url && (
          <img
            src={resolveApiUrl(item.thumbnail_url)}
            alt=""
            loading="lazy"
            onError={(event) => {
              event.currentTarget.hidden = true;
            }}
          />
        )}
      </div>
      <div className="research-detail">
        <EntryDate date={item.publication_date} />
        <h2>
          <a href={item.url} target="_blank" rel="noopener noreferrer">
            {item.title} <span className="diagonal-arrow" aria-hidden="true" />
          </a>
        </h2>
        <p>{item.description}</p>
        <div className="research-actions">
          <button type="button" onClick={() => onInquire(item.title)}>
            Inquire <span className="diagonal-arrow" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export function ArchivePage(props: ArchivePageProps) {
  const { kind } = props;
  const [items, setItems] = useState<ContentEntry[]>(
    () => getCachedContentEntries(kind) ?? [],
  );
  const [loading, setLoading] = useState(
    () => getCachedContentEntries(kind) === undefined,
  );
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState("");

  useEffect(() => {
    let active = true;
    void getContentEntries(kind)
      .then((entries) => {
        if (active) setItems(entries);
      })
      .catch(() => {
        if (active) {
          setError("The archive could not be loaded. Please try again later.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [kind]);

  const research = kind === "research";
  const years = [
    ...new Set(items.map((item) => item.publication_date.slice(0, 4))),
  ]
    .sort()
    .reverse();
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const visibleItems = items.filter(
    (item) =>
      (!year || item.publication_date.startsWith(year)) &&
      (!normalizedQuery ||
        item.title.toLocaleLowerCase().includes(normalizedQuery) ||
        item.description.toLocaleLowerCase().includes(normalizedQuery)),
  );

  return (
    <section className="archive-index">
      <div className={`index-header ${research ? "index-header-ruled" : ""}`}>
        <div>
          <p className="folio-label">
            {research
              ? "Folio 002 // Published research"
              : "Folio 003 // Writings"}
          </p>
          <h1>{research ? "Research" : "Writings"}</h1>
        </div>
        {research && years.length > 1 && (
          <div
            className="year-filters"
            role="group"
            aria-label="Filter by publication year"
          >
            {["", ...years].map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={year === option}
                onClick={() => setYear(option)}
              >
                {option || "All years"}
              </button>
            ))}
          </div>
        )}
      </div>

      {loading && (
        <p className="archive-status" role="status">
          Loading archive…
        </p>
      )}
      {error && (
        <p className="archive-status archive-error" role="alert">
          {error}
        </p>
      )}
      {!loading && !error && !items.length && (
        <p className="archive-status">
          {research
            ? "No research has been published here yet."
            : "No writings have been published here yet."}
        </p>
      )}
      {!loading && !error && items.length > 0 && (
        <>
          <label className="archive-search">
            <span>Search /</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter archive"
              aria-label={`Search ${kind}`}
            />
          </label>
          {!visibleItems.length ? (
            <p className="archive-status" role="status">
              No matching archive entries.
            </p>
          ) : props.kind === "research" ? (
            <div className="research-stack">
              {visibleItems.map((item) => (
                <ResearchEntry
                  key={item.id}
                  item={item}
                  onInquire={props.onInquire}
                />
              ))}
            </div>
          ) : (
            <ul className="writings-list">
              {visibleItems.map((item) => (
                <li key={item.id}>
                  <a
                    className="writing-entry"
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <div>
                      <EntryDate date={item.publication_date} />
                      <h2>{item.title}</h2>
                      <p>{item.description}</p>
                    </div>
                    <span className="diagonal-arrow" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
