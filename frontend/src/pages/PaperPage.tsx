import { Suspense, type MouseEvent } from "react";
import type { Paper } from "../papers";

type PaperPageProps = {
  paper?: Paper;
  onBack: (event: MouseEvent<HTMLAnchorElement>) => void;
  onInquire: (title: string) => void;
};

const publicationMonth = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export function PaperPage({ paper, onBack, onInquire }: PaperPageProps) {
  const Article = paper?.article;
  return (
    <div className="paper-view">
      <a className="paper-back" href="/research" onClick={onBack}>
        <span aria-hidden="true">← </span>Back to Research
      </a>
      {paper ? (
        <article
          className="folio-sheet paper-sheet"
          aria-labelledby="paper-title"
        >
          <header className="paper-header">
            <p className="paper-meta">
              {paper.venue} ·{" "}
              <time dateTime={paper.published}>
                {publicationMonth.format(
                  new Date(`${paper.published}-01T00:00:00Z`),
                )}
              </time>
            </p>
            <h1 id="paper-title">{paper.title}</h1>
            <p className="paper-authors">{paper.authors.join(", ")}</p>
            <p className="paper-summary">{paper.summary}</p>
            <div className="paper-actions">
              <a
                href={paper.publicationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Read on IEEE Xplore{" "}
                <span className="diagonal-arrow" aria-hidden="true" />
              </a>
              <button type="button" onClick={() => onInquire(paper.title)}>
                Inquire
              </button>
            </div>
          </header>
          {Article && (
            <div className="paper-body">
              <Suspense fallback={<p role="status">Loading paper…</p>}>
                <Article />
              </Suspense>
            </div>
          )}
          <footer className="paper-reference">
            DOI <a href={`https://doi.org/${paper.doi}`}>{paper.doi}</a>
          </footer>
        </article>
      ) : (
        <div className="index-header">
          <h1>Paper not found</h1>
        </div>
      )}
    </div>
  );
}
