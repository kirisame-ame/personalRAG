import { useEffect, useRef } from "react";
import { CapacitySweep, PublishedPromptTest } from "./CapacitySweep";
import { PublishedExamples } from "./PublishedExamples";
import data from "./reruns.json";

type Comparison = (typeof data.featured | typeof data.archive)[number];

function PromptComparison({ comparison }: { comparison: Comparison }) {
  const context = useRef<HTMLDetailsElement>(null);
  const responses = [
    { title: "Production prompt", text: comparison.production },
    { title: "Softened prompt", text: comparison.softened },
  ];

  return (
    <details className="paper-disclosure" id={comparison.id}>
      <summary>
        {comparison.pattern && <strong>{comparison.pattern}</strong>}
        <span>{comparison.question}</span>
      </summary>
      <div className="paper-disclosure-body">
        {comparison.explanation && <p>{comparison.explanation}</p>}
        <div className="paper-comparison-grid">
          {responses.map(({ title, text }) => (
            <div key={title} className="paper-evidence-panel">
              <h3>{title}</h3>
              <p className="paper-response-text">
                {text.split(/(\[S\d+\])/g).map((part, index) => {
                  const citation = part.match(/^\[(S\d+)\]$/);
                  const sourceId =
                    citation && `${comparison.id}-${citation[1].toLowerCase()}`;
                  return sourceId &&
                    comparison.excerpts.some(
                      (excerpt) => excerpt.id === sourceId,
                    ) ? (
                    <a
                      key={`${sourceId}-${index}`}
                      href={`#${sourceId}`}
                      onClick={() => {
                        if (context.current) context.current.open = true;
                      }}
                    >
                      {part}
                    </a>
                  ) : (
                    part
                  );
                })}
              </p>
            </div>
          ))}
        </div>
        <p className="paper-note">{comparison.record}</p>
        <details className="paper-disclosure paper-context" ref={context}>
          <summary>
            Shared context · {comparison.excerpts.length} excerpts
          </summary>
          <div className="paper-disclosure-body">
            {comparison.excerpts.map((excerpt) => (
              <div className="paper-excerpt" id={excerpt.id} key={excerpt.id}>
                <h3>{excerpt.title}</h3>
                <p>{excerpt.text}</p>
              </div>
            ))}
          </div>
        </details>
      </div>
    </details>
  );
}

function ResultSummary({ result }: { result: (typeof data.results)[number] }) {
  return (
    <div className="paper-result">
      <h3>
        {result.title === "Kaggle rerun" ? "Rerun results" : result.title}
      </h3>
      <p className="paper-note">{result.label}</p>
      <dl>
        {result.measures.map((measure) => (
          <div key={measure.label}>
            <dt>{measure.label}</dt>
            <dd>{measure.value}</dd>
            <dd className="paper-note">{measure.sample}</dd>
          </div>
        ))}
      </dl>
      <p className="paper-note">{result.note}</p>
    </div>
  );
}

export default function RagOverRefusalArticle() {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    for (
      let details = target?.closest("details");
      details;
      details = details.parentElement?.closest("details")
    ) {
      details.open = true;
    }
    target?.scrollIntoView();
  }, []);

  return (
    <>
      <nav className="paper-sections" aria-label="On this page">
        <a href="#method">Method</a>
        <a href="#examples">Examples</a>
        <a href="#model-comparison">Models</a>
        <a href="#results">Results</a>
        <a href="#kaggle">Kaggle rerun</a>
      </nav>
      <div className="paper-finding">
        <p>
          In the published PeerQA run, <strong>{data.finding[0]}</strong>{" "}
          {data.finding[1]}
        </p>
        <p className="paper-note">{data.finding[2]}</p>
      </div>

      <section
        className="paper-section"
        id="method"
        aria-labelledby="method-title"
      >
        <h2 id="method-title">What changed in the prompt</h2>
        <p className="paper-section-intro">{data.methodIntro}</p>
        <div className="paper-comparison-grid">
          {data.clauses.map((clause) => (
            <figure key={clause.title} className="paper-evidence-panel">
              <figcaption className="paper-clause-title">
                {clause.title}
              </figcaption>
              <blockquote>{clause.text}</blockquote>
            </figure>
          ))}
        </div>
        <PublishedPromptTest />
      </section>

      <PublishedExamples />
      <CapacitySweep />

      <section
        className="paper-section"
        id="results"
        aria-labelledby="results-title"
      >
        <h2 id="results-title">Published results on PeerQA</h2>
        <p className="paper-section-intro">
          Both prompts received the same passages.
        </p>
        <ResultSummary result={data.results[0]} />
        <details className="paper-disclosure paper-conditioned-results">
          <summary>Published refusal rates by evidence condition</summary>
          <div className="paper-disclosure-body">
            <div
              className="paper-table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Published refusal rates table"
            >
              <table>
                <caption>{data.conditionedResults.caption}</caption>
                <thead>
                  <tr>
                    {data.conditionedResults.columns.map((column) => (
                      <th key={column} scope="col">
                        {column}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.conditionedResults.rows.map(([run, ...values]) => (
                    <tr key={run}>
                      <th scope="row">{run}</th>
                      {values.map((value, index) => (
                        <td key={data.conditionedResults.columns[index + 1]}>
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="paper-note">{data.conditionedResults.note}</p>
          </div>
        </details>
      </section>

      <section
        className="paper-section"
        id="kaggle"
        aria-labelledby="kaggle-title"
      >
        <h2 id="kaggle-title">Supplement: Kaggle rerun</h2>
        <p className="paper-section-intro">{data.rerunNote}</p>
        <ResultSummary result={data.results[1]} />
        <details className="paper-disclosure paper-conditioned-results">
          <summary>Examples from the Kaggle rerun</summary>
          <div className="paper-disclosure-body paper-stack">
            <p>{data.examplesIntro}</p>
            {data.featured.map((comparison) => (
              <PromptComparison key={comparison.id} comparison={comparison} />
            ))}
            <details className="paper-disclosure" id="archive">
              <summary>
                See all {data.archive.length} Kaggle comparisons
              </summary>
              <div className="paper-disclosure-body paper-stack">
                <p>{data.archiveIntro}</p>
                {data.archive.map((comparison) => (
                  <PromptComparison
                    key={comparison.id}
                    comparison={comparison}
                  />
                ))}
              </div>
            </details>
          </div>
        </details>
        <p className="paper-note">
          <a href="https://aclanthology.org/2025.naacl-long.22/">PeerQA v1.0</a>{" "}
          by Baumgärtner, Briscoe &amp; Gurevych. Benchmark material is shared
          under{" "}
          <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">
            CC BY-NC-SA 4.0
          </a>
          .
        </p>
      </section>
    </>
  );
}
