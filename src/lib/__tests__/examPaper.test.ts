import { describe, expect, it } from 'vitest';
import {
  createExamPaperCodeMap,
  formatPaperDisplayLabel,
  resolveExamPaperCode,
  resolveExamPaperNumber,
} from '../examPaper';

describe('exam paper classification', () => {
  it('classifies only explicitly resolved Paper 1 and Paper 2 numbers', () => {
    expect(resolveExamPaperCode(1)).toBe('paper_1');
    expect(resolveExamPaperCode(2)).toBe('paper_2');
    expect(resolveExamPaperNumber(1)).toBe(1);
    expect(resolveExamPaperNumber(2)).toBe(2);
    for (const paperNumber of [null, undefined, 0, 3, -1, NaN, '1', '2', 'paper_1']) {
      expect(resolveExamPaperCode(paperNumber)).toBeNull();
      expect(resolveExamPaperNumber(paperNumber)).toBeNull();
    }
  });

  it('keeps missing paper records and invalid paper numbers unresolved', () => {
    const paperCodes = createExamPaperCodeMap([
      { id: 'paper-one', paper_number: 1 },
      { id: 'paper-two', paper_number: 2 },
      { id: 'paper-invalid', paper_number: 9 },
      { id: 'paper-null', paper_number: null },
    ]);

    expect(paperCodes.get('paper-one')).toBe('paper_1');
    expect(paperCodes.get('paper-two')).toBe('paper_2');
    expect(paperCodes.get('paper-invalid')).toBeNull();
    expect(paperCodes.get('paper-null')).toBeNull();
    expect(paperCodes.get('unknown-subject-paper')).toBeUndefined();
    expect(formatPaperDisplayLabel(paperCodes.get('paper-invalid'))).toBe('Unassigned');
  });
});
