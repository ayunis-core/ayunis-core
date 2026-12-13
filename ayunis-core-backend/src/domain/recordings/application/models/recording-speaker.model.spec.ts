import {
  resolveSpeakerNames,
  type RecordingSpeaker,
} from './recording-speaker.model';

describe(resolveSpeakerNames.name, () => {
  const speakers: RecordingSpeaker[] = [
    { number: 1, label: 'speaker_0', name: 'Daniel Benner', suggested: false },
    { number: 2, label: 'speaker_1', name: null, suggested: false },
    {
      number: 12,
      label: 'speaker_11',
      name: 'Kämmerin  Weber',
      suggested: true,
    },
  ];

  it('names the speaker of every transcript line, leaving unnamed speakers and the spoken text as they are', () => {
    expect(
      resolveSpeakerNames(
        [
          '[00:00:00.200 - 00:00:01.900] Speaker 1: Wie sagte Speaker 2: gut.',
          '[00:00:02.000 - 00:00:03.900] Speaker 2: Danke.',
          '[00:00:04.000 - 00:00:05.000] Speaker 12: Der Haushalt.',
          '[00:00:05.000 - 00:00:06.000] Ohne Sprecher.',
        ].join('\n'),
        speakers,
      ),
    ).toBe(
      [
        '[00:00:00.200 - 00:00:01.900] Daniel Benner: Wie sagte Speaker 2: gut.',
        '[00:00:02.000 - 00:00:03.900] Speaker 2: Danke.',
        '[00:00:04.000 - 00:00:05.000] Kämmerin Weber: Der Haushalt.',
        '[00:00:05.000 - 00:00:06.000] Ohne Sprecher.',
      ].join('\n'),
    );
  });

  it('replaces every speaker token with the name, or "Speaker N" while unnamed or unknown', () => {
    expect(
      resolveSpeakerNames(
        '- {{speaker:1}} (Vorsitz)\n- {{speaker:2}}\n- {{speaker:7}} und {{speaker:12}}',
        speakers,
      ),
    ).toBe(
      '- Daniel Benner (Vorsitz)\n- Speaker 2\n- Speaker 7 und Kämmerin Weber',
    );
  });

  it('does not resolve tokens a name brings along', () => {
    expect(
      resolveSpeakerNames('{{speaker:1}} und {{speaker:2}}', [
        {
          number: 1,
          label: 'speaker_0',
          name: '{{speaker:2}}',
          suggested: false,
        },
        { number: 2, label: 'speaker_1', name: 'Weber', suggested: false },
      ]),
    ).toBe('{{speaker:2}} und Weber');
  });

  it('formats names for the output, but not the text around them', () => {
    expect(
      resolveSpeakerNames(
        '<b>{{speaker:1}}</b>',
        [{ number: 1, label: 'speaker_0', name: 'A & <B>', suggested: false }],
        (name) => name.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`),
      ),
    ).toBe('<b>A &#38; &#60;B&#62;</b>');
  });
});
