const API_URL = 'https://api.anthropic.com/v1/messages';

function songToText(song) {
  if (!song) return '(no song loaded)';
  const sections = song.sections
    .map(s => {
      const lines = s.lines
        .map(l => [l.chords || '', l.lyrics || ''].filter(Boolean).join('\n'))
        .join('\n');
      return `[${s.label}]\n${lines}`;
    })
    .join('\n\n');

  return `Title: ${song.title || 'Untitled'}
Key: ${song.key || '—'}   Tempo: ${song.tempo || '—'} BPM

${sections}`;
}

export async function sendChatMessage(apiKey, messages, song) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: `You are a helpful songwriting assistant. You help the user write, refine, and improve their songs — lyrics, chord progressions, structure, rhyme, melody ideas, and creative direction.

The song the user is currently working on:

${songToText(song)}

Keep responses concise and practical. When suggesting lyric changes, show them clearly. Use standard chord notation (G, Em, C/G, etc.).`,
      messages,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  return data.content[0].text;
}

export async function parseVoiceInput(apiKey, speech) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      system: `Parse spoken songwriter input into structured song lines. Return ONLY valid JSON, no explanation.

Format: { "lines": [{ "chords": "G    Em", "lyrics": "some lyric line" }] }

Rules:
- Put chords on the chords field, using spaces to position them over the syllable they fall on
- If no chords mentioned, use empty string for chords
- Split into multiple lines naturally (one phrase per line)
- Ignore filler words like "um", "uh"`,
      messages: [{ role: 'user', content: `Spoken input: "${speech}"` }],
    }),
  });

  if (!res.ok) return null;
  const data = await res.json();
  try {
    const text = data.content[0].text;
    const json = text.match(/\{[\s\S]*\}/)?.[0];
    return JSON.parse(json);
  } catch {
    return null;
  }
}
