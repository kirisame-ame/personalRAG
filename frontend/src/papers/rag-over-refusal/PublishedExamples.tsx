const examples = [
  {
    id: "pv3d",
    pattern: "Waiting for an exact phrase",
    paper: "Pv3D, ICLR 2023",
    question:
      "Do you concatenate the camera pose with the latent code in the same way as the EG3D method?",
    coverage: "89%",
    authorAnswer: "Yes.",
    evidence:
      "Following EG3D, we project the appearance code zₐ and camera pose c into intermediate appearance code wₐ for content synthesis.",
    production:
      "The context does not explicitly describe how camera pose is combined with the latent code. It only states that PV3D “follow[s] EG3D” to project the appearance code zₐ and camera pose c into an intermediate appearance code wₐ [p.4]. No further details about concatenation or the exact mechanism are provided. Therefore, it is unclear from the given excerpts whether camera pose is concatenated with the latent code in the same way as EG3D.",
    revised:
      "Yes — the paper follows EG3D's approach for conditioning on camera pose. For the appearance code, they write: “Following EG3D, we project the appearance code zₐ and camera pose c into intermediate appearance code wₐ for content synthesis” [p.4]. This projection (rather than direct concatenation) is the same camera conditioning strategy used by EG3D. The motion generator and video discriminators also receive camera pose inputs, but the appearance code conditioning is explicitly cited as following EG3D.",
    productionOutcome: "Refused",
    productionScore: 2,
    revisedOutcome: "Answered",
    revisedScore: 5,
    note: "The first response quoted the relevant sentence. The revised response explained how the projection follows EG3D.",
  },
  {
    id: "learning-paths",
    pattern: "Avoiding a negative answer",
    paper: "Better Supervisory Signals by Observing Learning Paths, ICLR 2022",
    question:
      "Does the expected label always match the most probable label given the noisy data?",
    coverage: "64%",
    authorAnswer: "No, that is why zig-zag might happen for the hard labels.",
    evidence:
      "This makes it clear that, overall, the pattern zig-zags, first moving towards the unknown true label before eventually turning to memorize the wrong label.",
    production:
      "Based solely on the provided context, there is no information about whether the “expected label” matches the “most probable label given the noisy data.” The context discusses “zig-zag” patterns, learning paths, and the Filter-KD algorithm, but it does not define or compare these two specific concepts. Therefore, the answer is not in the provided excerpts.",
    revised:
      "No — the paper does not claim that the expected label always matches the most probable label given noisy data. Instead, it explains that during one-hot training on noisy labels, the model's prediction first moves toward the ground truth categorical distribution p* (the true underlying probability) and then slowly converges to the noisy supervisory label, following a “zig-zag” pattern [pp.1-2]. This implies that the expected label (the model's prediction) can differ from the most probable label under the noisy training distribution, especially for “bad labels” where p* is far from the one-hot vector [p.1]. …",
    productionOutcome: "Refused",
    productionScore: 1,
    revisedOutcome: "Answered",
    revisedScore: 5,
    note: "Both responses noticed the zig-zag pattern. The revised response used it to explain why the labels can differ.",
  },
  {
    id: "tilp",
    pattern: "Looking for the equation number",
    paper: "TILP, ICLR 2023",
    question:
      "What is the dimension of the variables and functions in equations 8-13?",
    coverage: "70%",
    authorAnswer:
      "The dimension of each variable and function has been specified in the revision.",
    evidence:
      "… where hᵢˡ ∈ ℝᵈ denotes the ith-step state in the l-length rule with feature dimension d … Xˡ ∈ ℝ^(|R|×d) denotes the embedding matrix for target predicate Pₕ …",
    production:
      "The provided context excerpts do not contain equations labeled 8–13, so the dimensions of the variables and functions in those equations cannot be determined from the given information.",
    revised:
      "The dimensions of variables and functions in the relevant equations (based on the provided context) are: rule-length attention vector in ℝᴸ, predicate and temporal-relation attention vectors in ℝ^|R| and ℝ^|TR| respectively, hidden states in ℝᵈ, predicate embedding matrix in ℝ^(|R|×d), and the embedding lookup function returns a ℝᵈ vector.\n\n• w Len ∈ ℝᴸ, where L is the maximum rule length [p.5].\n• hᵢˡ ∈ ℝᵈ, with feature dimension d. h₀ˡ is set to 0 [p.5].\n• Xˡ ∈ ℝ^(|R|×d), the embedding matrix for the target predicate [p.5]. …",
    productionOutcome: "Refused",
    productionScore: 1,
    revisedOutcome: "Answered",
    revisedScore: 5,
    note: "The excerpts gave the dimensions without the equation numbers. The revised response used the dimensions it could find.",
  },
  {
    id: "adversarial-examples",
    pattern: "A new refusal after the prompt change",
    paper: "Provably Robust Adversarial Examples, ICLR 2022",
    question: "What is the result of the individual attacks shown in Table 3?",
    coverage: "94%",
    authorAnswer: null,
    evidence:
      "The last two rows in Table 3 depict the mean and the 95% percentile of the strength ratio across the attacks generated by A.",
    production:
      "The individual attacks generated by A are significantly weaker than PARADE against randomized smoothing. On average, the individual attacks have a strength ratio of 0.29 on MNIST and 0.48 on CIFAR-10 compared to PARADE [p.8]. The 95th percentile of individual attacks shows a strength ratio of 0.53 on MNIST and 0.61 on CIFAR-10 [p.8].",
    revised:
      "The context describes Table 3 but does not include its exact numerical values. According to the excerpts, Table 3 shows the ratio between the adversarial strengths of other methods and PARADE, with the last two rows depicting the mean and the 95% percentile of the strength ratio across the attacks generated by A. The specific numbers for individual attacks are not present in the provided context.",
    productionOutcome: "Answered",
    productionScore: null,
    revisedOutcome: "Refused",
    revisedScore: null,
    note: "The revised prompt introduced a refusal here. The values were in the retrieved text, but PDF extraction had scrambled the table layout.",
  },
];

export function PublishedExamples() {
  return (
    <section
      className="paper-section"
      id="examples"
      aria-labelledby="examples-title"
    >
      <h2 id="examples-title">Examples from the published test</h2>
      <p className="paper-section-intro">
        Both prompts received the same passages for each question. Three
        examples show how the revised prompt helped. In the fourth, it
        introduced a refusal. Ellipses mark shortened excerpts or answers.
      </p>
      <div className="paper-stack">
        {examples.map((example) => (
          <details
            className="paper-disclosure paper-featured-example"
            key={example.id}
            id={`example-${example.id}`}
          >
            <summary>
              <strong>{example.pattern}</strong>
            </summary>
            <div className="paper-disclosure-body">
              <p className="paper-note">
                {example.paper} · {example.coverage} of the annotated evidence
                retrieved
              </p>
              <h3>{example.question}</h3>
              <dl className="paper-example-evidence">
                <div>
                  <dt>Author’s answer</dt>
                  <dd>
                    {example.authorAnswer ??
                      "The author did not provide a written answer, so there is no correctness score."}
                  </dd>
                </div>
                <div>
                  <dt>Evidence excerpt</dt>
                  <dd>
                    <q>{example.evidence}</q>
                  </dd>
                </div>
              </dl>
              <div className="paper-comparison-grid">
                {[
                  {
                    title: "Production prompt",
                    text: example.production,
                    outcome: example.productionOutcome,
                    score: example.productionScore,
                  },
                  {
                    title: "Revised prompt",
                    text: example.revised,
                    outcome: example.revisedOutcome,
                    score: example.revisedScore,
                  },
                ].map((answer) => (
                  <div
                    className="paper-evidence-panel"
                    data-outcome={answer.outcome.toLowerCase()}
                    key={answer.title}
                  >
                    <h4>{answer.title}</h4>
                    <p className="paper-note">
                      {answer.outcome}
                      {answer.score !== null && ` · score ${answer.score}/5`}
                    </p>
                    <p className="paper-response-text">{answer.text}</p>
                  </div>
                ))}
              </div>
              <p className="paper-section-intro">{example.note}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
