import { lazy, type ComponentType } from "react";
import type { ContentEntry } from "../content";

export type Paper = {
  slug: string;
  title: string;
  summary: string;
  authors: readonly string[];
  published: string;
  venue: string;
  doi: string;
  publicationUrl: string;
  article: ComponentType;
};

const papers: readonly Paper[] = [
  {
    slug: "rag-over-refusal",
    title:
      "Refusing with the Evidence in Context: A Decision-Boundary Account of Over-Refusal in a Deployed Scientific RAG System",
    summary:
      "Published results and a Kaggle rerun on why a deployed scientific RAG assistant refuses answerable questions even with the evidence in context.",
    authors: [
      "M. Nazhif Rizani",
      "Razi Rachman Widyadhana",
      "William Andrian Dharma Tunggara",
      "Ayu Purwarianti",
    ],
    published: "2026-10",
    venue: "ICAICTA 2026",
    doi: "10.1109/icaicta72237.2026.11811758",
    publicationUrl: "https://ieeexplore.ieee.org/document/11811758",
    article: lazy(() => import("./rag-over-refusal/RagOverRefusalArticle")),
  },
];

export function paperPath(paper: Paper) {
  return `/research/${paper.slug}`;
}

export function findPaper(path: string) {
  return papers.find((paper) => paperPath(paper) === path);
}

export type ArchiveEntry = Pick<
  ContentEntry,
  "id" | "title" | "description" | "url" | "publication_date" | "thumbnail_url"
> & { paperPath?: string };

export function includePaperPages(
  entries: readonly ContentEntry[],
): ArchiveEntry[] {
  const listedPapers = new Set<Paper>();
  const index: ArchiveEntry[] = [];

  for (const entry of entries) {
    const url = entry.url.split(/[?#]/, 1)[0].replace(/\/$/, "");
    const paper = papers.find(
      (candidate) =>
        url === candidate.publicationUrl ||
        url.toLowerCase() === `https://doi.org/${candidate.doi}` ||
        url === `${window.location.origin}${paperPath(candidate)}` ||
        entry.title.trim().toLowerCase() === candidate.title.toLowerCase(),
    );
    if (!paper) {
      index.push(entry);
    } else if (!listedPapers.has(paper)) {
      index.push({ ...entry, title: paper.title, paperPath: paperPath(paper) });
      listedPapers.add(paper);
    }
  }

  for (const paper of papers) {
    if (listedPapers.has(paper)) continue;
    index.push({
      id: paperPath(paper),
      title: paper.title,
      description: paper.summary,
      url: paper.publicationUrl,
      publication_date: paper.published,
      thumbnail_url: "",
      paperPath: paperPath(paper),
    });
  }

  return index.sort((a, b) =>
    b.publication_date.localeCompare(a.publication_date),
  );
}
