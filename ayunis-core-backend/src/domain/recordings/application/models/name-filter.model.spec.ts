import { NameFilter } from './name-filter.model';

describe(NameFilter.name, () => {
  it('matches every whole word of a name, ignoring case', () => {
    expect(new NameFilter('Daniel').matches('Daniel Benner')).toBe(true);
    expect(new NameFilter('benner').matches('Daniel Benner')).toBe(true);
    expect(new NameFilter('BENNER daniel').matches('Daniel Benner')).toBe(true);
    expect(new NameFilter('Müller').matches('Dr. MÜLLER')).toBe(true);
  });

  it('does not match part of a word', () => {
    expect(new NameFilter('Dan').matches('Daniel Benner')).toBe(false);
    expect(new NameFilter('Speaker 1').matches('Speaker 12')).toBe(false);
  });

  it('needs every word of the filter in the name', () => {
    expect(new NameFilter('Daniel Meier').matches('Daniel Benner')).toBe(false);
  });

  it('may match an unnamed speaker only with "speaker" and a number', () => {
    expect(new NameFilter('Speaker 2').mayMatchUnnamedSpeaker()).toBe(true);
    expect(new NameFilter('speaker').mayMatchUnnamedSpeaker()).toBe(true);
    expect(new NameFilter('Daniel').mayMatchUnnamedSpeaker()).toBe(false);
    expect(new NameFilter('Speaker Daniel').mayMatchUnnamedSpeaker()).toBe(
      false,
    );
  });
});
