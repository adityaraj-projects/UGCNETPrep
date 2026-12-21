export type ExamPaperCode = 'paper_1' | 'paper_2';

export function resolveExamPaperNumber(paperNumber: unknown): 1 | 2 | null {
  if (paperNumber === 1) return 1;
  if (paperNumber === 2) return 2;
  return null;
}

export function resolveExamPaperCode(paperNumber: unknown): ExamPaperCode | null {
  const resolvedNumber = resolveExamPaperNumber(paperNumber);
  if (resolvedNumber === 1) return 'paper_1';
  if (resolvedNumber === 2) return 'paper_2';
  return null;
}

export function createExamPaperCodeMap(
  papers: readonly { id: string; paper_number: unknown }[],
): Map<string, ExamPaperCode | null> {
  return new Map(papers.map((paper) => [paper.id, resolveExamPaperCode(paper.paper_number)]));
}

export function formatPaperDisplayLabel(
  paperCode: ExamPaperCode | null | undefined,
): 'Paper 1' | 'Paper 2' | 'Unassigned' {
  if (paperCode === 'paper_1') return 'Paper 1';
  if (paperCode === 'paper_2') return 'Paper 2';
  return 'Unassigned';
}
