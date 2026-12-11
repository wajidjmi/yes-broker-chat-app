import { isLegalDoc, LEGAL_DOCS, LEGAL_DOCUMENTS } from './documents';

describe('legal documents', () => {
  it('sirf privacy / terms route maanta hai', () => {
    expect(isLegalDoc('privacy')).toBe(true);
    expect(isLegalDoc('terms')).toBe(true);
    expect(isLegalDoc('../etc')).toBe(false);
    expect(isLegalDoc(undefined)).toBe(false);
  });

  it.each(LEGAL_DOCS)('%s: date, sections aur grievance contact wala hissa hai', (doc) => {
    const d = LEGAL_DOCUMENTS[doc];
    expect(d.lastUpdated).toMatch(/\d{4}$/);
    expect(d.sections.length).toBeGreaterThan(5);
    expect(d.sections.at(-1)?.heading).toMatch(/Grievance/);
    // Heading unique (React key)
    expect(new Set(d.sections.map((s) => s.heading)).size).toBe(d.sections.length);
  });

  it('privacy: DPDP ke zaroori hisse (data + purpose, consent wapas, rights, Board)', () => {
    const text = JSON.stringify(LEGAL_DOCUMENTS.privacy);
    for (const must of [
      'Withdrawing consent',
      'Data Protection Board',
      'Nominate',
      'Mobile number:',
    ])
      expect(text).toContain(must);
  });
});
