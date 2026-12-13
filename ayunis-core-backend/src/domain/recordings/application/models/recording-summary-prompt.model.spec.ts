import {
  RECORDING_TITLE_MAX_LENGTH,
  splitRecordingSummaryTitle,
} from './recording-summary-prompt.model';

describe(splitRecordingSummaryTitle.name, () => {
  const minutes = '## Thema\n\nHaushalt 2027';

  it('takes the title off the minutes, so the stored summary starts with its first section', () => {
    expect(
      splitRecordingSummaryTitle(`\n#   Haushalt 2027  \n\n${minutes}\n`),
    ).toEqual({ title: 'Haushalt 2027', summary: minutes });
  });

  it('finds no title in minutes without a level-1 heading and keeps them as they are', () => {
    expect(splitRecordingSummaryTitle(`${minutes}\n`)).toEqual({
      title: null,
      summary: minutes,
    });
    expect(splitRecordingSummaryTitle(`#Haushalt\n${minutes}`)).toEqual({
      title: null,
      summary: `#Haushalt\n${minutes}`,
    });
  });

  it('ignores a level-1 heading that is not the first line, so no part of the minutes becomes the name', () => {
    const answer = `## Thema\n\n# Haushalt 2027\n\nBeschlossen.`;

    expect(splitRecordingSummaryTitle(answer)).toEqual({
      title: null,
      summary: answer,
    });
  });

  it('cuts an overlong title to the maximum length', () => {
    const { title } = splitRecordingSummaryTitle(
      `# ${'Sitzung des Bauausschusses '.repeat(5)}\n${minutes}`,
    );

    expect(title).toHaveLength(RECORDING_TITLE_MAX_LENGTH);
    expect(title).toMatch(/^Sitzung des Bauausschusses Sitzung/);
  });

  it('strips an empty title line or one naming a speaker by token without using it as the name', () => {
    expect(splitRecordingSummaryTitle(`#  \n${minutes}`)).toEqual({
      title: null,
      summary: minutes,
    });
    expect(
      splitRecordingSummaryTitle(`# Gespräch mit {{speaker:1}}\n${minutes}`),
    ).toEqual({ title: null, summary: minutes });
  });
});
