const generators = [
  {
    model: "deepseek-v4-flash",
    size: "284B MoE",
    refusal: 19.4,
    refusalInterval: "15.8–23.3",
    answering: 58.8,
    answeringInterval: "50.9–66.1",
    score: 3.85,
  },
  {
    model: "gpt-oss-120b",
    size: "120B",
    refusal: 17.2,
    refusalInterval: "13.6–20.9",
    answering: 71.5,
    answeringInterval: "64.8–78.2",
    score: 4.16,
  },
  {
    model: "Llama-3.1-8B-Instruct",
    size: "8B",
    refusal: 9.5,
    refusalInterval: "6.8–12.4",
    answering: 89.1,
    answeringInterval: "84.2–93.9",
    score: 3.17,
  },
  {
    model: "DS-R1-Distill-Llama-8B",
    size: "8B",
    refusal: 5.8,
    refusalInterval: "3.6–8.3",
    answering: 92.7,
    answeringInterval: "88.5–96.4",
    score: 4.03,
  },
  {
    model: "DS-R1-Distill-Qwen-7B",
    size: "7B",
    refusal: 4.9,
    refusalInterval: "2.9–7.0",
    answering: 86.7,
    answeringInterval: "81.2–91.5",
    score: 3.96,
  },
];

const plotX = (rate: number) => 48 + (rate / 25) * 350;
const plotY = (rate: number) => 192 - (rate / 100) * 170;

export function CapacitySweep() {
  return (
    <section
      className="paper-section"
      id="model-comparison"
      aria-labelledby="model-comparison-title"
    >
      <h2 id="model-comparison-title">How model size affected refusals</h2>
      <p className="paper-section-intro">
        We ran five models on the same 577 PeerQA questions using the same
        retrieved passages and prompt, without a reranker. The two larger models
        refused 17–19% of answerable questions, compared with 5–10% for the
        three smaller models. The smaller models also answered 87–93% of
        unanswerable questions, compared with 59–72% for the larger models.
      </p>
      <figure className="paper-plot">
        <svg
          viewBox="0 0 420 244"
          role="img"
          aria-labelledby="model-plot-title model-plot-desc"
        >
          <title id="model-plot-title">
            Refusal and answering errors for five models
          </title>
          <desc id="model-plot-desc">
            The smaller models are in the upper left, where fewer answerable
            questions are refused and more unanswerable questions are answered.
            The larger models are farther right and lower. The table gives exact
            values for each numbered point.
          </desc>
          {[0, 25, 50, 75, 100].map((rate) => (
            <g key={rate}>
              <line x1="48" y1={plotY(rate)} x2="398" y2={plotY(rate)} />
              <text x="42" y={plotY(rate) + 4} textAnchor="end">
                {rate}%
              </text>
            </g>
          ))}
          {[0, 5, 10, 15, 20, 25].map((rate) => (
            <text key={rate} x={plotX(rate)} y="210" textAnchor="middle">
              {rate}%
            </text>
          ))}
          <text x="49" y="13">
            Answers to unanswerable questions
          </text>
          <text x="223" y="232" textAnchor="middle">
            Refusals of answerable questions
          </text>
          {generators.map((generator, index) => (
            <g key={generator.model} className="paper-plot-point">
              <circle
                cx={plotX(generator.refusal)}
                cy={plotY(generator.answering)}
                r="4"
              />
              <text
                x={plotX(generator.refusal) + 8}
                y={plotY(generator.answering) + 4}
              >
                {index + 1}
              </text>
            </g>
          ))}
        </svg>
        <figcaption className="paper-note">
          Each point is one model. Lower rates are better on both axes.
        </figcaption>
      </figure>
      <div
        className="paper-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Five-model comparison table"
      >
        <table>
          <caption>
            Table V results. Rates in parentheses are 95% bootstrap confidence
            intervals.
          </caption>
          <thead>
            <tr>
              <th scope="col">Model</th>
              <th scope="col">Size</th>
              <th scope="col">Wrongly refused</th>
              <th scope="col">Wrongly answered</th>
              <th scope="col">Score when answered (out of 5)</th>
            </tr>
          </thead>
          <tbody>
            {generators.map((generator, index) => (
              <tr key={generator.model}>
                <th scope="row">
                  {index + 1}. {generator.model}
                </th>
                <td>{generator.size}</td>
                <td>
                  {generator.refusal}%{" "}
                  <small>({generator.refusalInterval}%)</small>
                </td>
                <td>
                  {generator.answering}%{" "}
                  <small>({generator.answeringInterval}%)</small>
                </td>
                <td>{generator.score.toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="paper-section-intro">
        The confidence intervals separate the two size groups, but overlap
        within each group. We tested models from different families, so this
        comparison cannot isolate the effect of size. Answer scores come from
        Prometheus and cover only questions each model answered.
      </p>
    </section>
  );
}

export function PublishedPromptTest() {
  return (
    <div className="paper-published-test">
      <h3 className="paper-rerun-title">What changed on the same questions</h3>
      <p className="paper-section-intro">
        In the published test, we kept the model, reranker, questions, and
        temperature fixed. On 412 answerable questions, refusals fell from 47 to
        33. On 165 unanswerable questions, the change in answers was within
        statistical uncertainty. Mean correctness rose from 3.66 to 4.03 out of
        5 on the 267 questions with an author answer.
      </p>
      <div
        className="paper-table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Published prompt comparison table"
      >
        <table>
          <caption>
            How the model responded to the 412 answerable questions
          </caption>
          <thead>
            <tr>
              <th scope="col">Production prompt</th>
              <th scope="col">Answered with the revised prompt</th>
              <th scope="col">Refused with the revised prompt</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Answered</th>
              <td>357</td>
              <td>8</td>
            </tr>
            <tr>
              <th scope="row">Refused</th>
              <td>22</td>
              <td>25</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p className="paper-section-intro">
        A second judge also found fewer refusals, from 68 to 46. Some individual
        labels were ambiguous on review. The overall drop is clearer than any
        one judgment about an answer.
      </p>
      <details className="paper-disclosure">
        <summary>Four examples from the published test</summary>
        <div className="paper-disclosure-body">
          <ul className="paper-example-notes">
            <li>
              <strong>Pv3D.</strong> The first answer quoted the passage about
              camera pose but said it was unclear how the pose was combined with
              the latent code. The revised answer explained that the paper uses
              a projection.
            </li>
            <li>
              <strong>Better Supervisory Signals.</strong> The first answer said
              the paper did not compare the expected label with the most likely
              noisy label. The revised answer explained why they can differ.
            </li>
            <li>
              <strong>TILP.</strong> The first answer stopped because the
              excerpts did not show the requested equation numbers. The revised
              answer listed dimensions that were stated in the excerpts.
            </li>
            <li>
              <strong>Provably Robust Adversarial Examples.</strong> The first
              answer extracted numeric results from Table 3. The revised answer
              said they were missing. The text extraction had scrambled the
              table layout.
            </li>
          </ul>
        </div>
      </details>
    </div>
  );
}
