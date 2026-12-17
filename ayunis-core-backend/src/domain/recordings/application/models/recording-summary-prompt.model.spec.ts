import {
  RECORDING_SUMMARY_RULES,
  RECORDING_TITLE_MAX_LENGTH,
  recordingSummaryInstructions,
  splitRecordingSummaryTitle,
} from './recording-summary-prompt.model';

describe(recordingSummaryInstructions.name, () => {
  const councilTemplate =
    'Schreibe ein förmliches Ratsprotokoll mit den Abschnitten Tagesordnung, Anwesende und Beschlüsse. Nenne die Anwesenden mit vollem Namen.';

  it('puts the fixed rules before any template, so minutes keep the language of the meeting, speaker tokens instead of names and a title line', () => {
    const instructions = recordingSummaryInstructions(`\n${councilTemplate}\n`);

    expect(instructions).toBe(
      `${RECORDING_SUMMARY_RULES}\n\n<template>\n${councilTemplate}\n</template>`,
    );
    expect(RECORDING_SUMMARY_RULES).toContain(
      'Write the minutes in the language of the transcript',
    );
    expect(RECORDING_SUMMARY_RULES).toContain(
      'write the speaker token {{speaker:N}}',
    );
    expect(RECORDING_SUMMARY_RULES).toContain(
      'Never write the name of a speaker anywhere in the minutes',
    );
    expect(RECORDING_SUMMARY_RULES).toContain(
      'Begin your answer with one line "# " followed by the title of the meeting',
    );
    expect(RECORDING_SUMMARY_RULES).toMatch(
      /Where the template contradicts them, follow the rules\.$/,
    );
  });
});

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
