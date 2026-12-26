/* Browser-only Hevy export reader. Keep raw text and names inside parse(). */
'use strict';
const HevyCSV = (() => {
  const desk = typeof module === 'undefined' ? Dispatch : require('./desk.js');
  const maxBytes = 12_000_000;
  const limitMessage = 'Choose a workout CSV up to 12 MB.';
  const headerMessage =
    'Choose an original Hevy workout export with one distance column (km or miles). Measurement files are unsupported.';
  class FormatError extends Error {}
  function fail(message) {
    throw new FormatError(message);
  }

  // Walk complete records so commas, doubled quotes and newlines in notes do
  // not affect set counts. Never echo field contents in an error message.
  function* records(text) {
    let row = [],
      cell = '',
      quoted = false,
      closed = false;
    for (let i = 0; i <= text.length; i++) {
      const c = i === text.length ? '\n' : text[i];
      if (quoted) {
        if (c !== '"') cell += c;
        else if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (c === ',' || c === '\n' || c === '\r') {
        row.push(cell);
        if (row.length > 80) fail(headerMessage);
        cell = '';
        closed = false;
        if (c !== ',') {
          if (c === '\r' && text[i + 1] === '\n') i++;
          if (row.length > 1 || row[0].trim()) yield row;
          row = [];
        }
      } else if (closed) {
        if (c !== ' ' && c !== '\t') fail('Unexpected text after a quoted field. Try the original CSV.');
      } else if (c === '"') {
        if (cell.trim()) fail('Unexpected quote in this file. Try the original CSV.');
        cell = '';
        quoted = true;
      } else cell += c;
      if (cell.length > 65536) fail('A field is unusually long. Choose the original Hevy CSV.');
    }
    if (quoted) fail('The CSV ends inside a quoted field. Export the file again.');
  }

  const months = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ];
  function date(raw, line) {
    const error =
      'Check the start time in record ' +
      line +
      '. Use English dates such as 5 Oct 2026, 17:30 or Oct 5, 2026, 5:30 PM.';
    const value = raw.trim().toLowerCase().replace(/\s+/g, ' ');
    const m = value.match(
      /^(?:(\d{1,2}) ([a-z]+)\.?|([a-z]+)\.? (\d{1,2})),? (\d{4}),? (?:at )?(\d{1,2}):(\d{2})(?::(\d{2}))?(?: ?([ap])\.?m\.?)?$/,
    );
    if (!m) fail(error);
    const day = Number(m[1] || m[4]),
      name = m[2] || m[3];
    const month = months.findIndex(
      (n) => name === n || name === n.slice(0, 3) || (name === 'sept' && n === 'september'),
    );
    let hour = Number(m[6]);
    const year = Number(m[5]),
      minute = Number(m[7]),
      second = Number(m[8] || 0);
    if (year < 1000 || month < 0 || day < 1 || minute > 59 || second > 59 || hour > 23) fail(error);
    if (m[9]) {
      if (hour < 1 || hour > 12) fail(error);
      hour = (hour % 12) + (m[9] === 'p' ? 12 : 0);
    }
    // The CSV has wall-clock times and no offset. Use UTC only as a stable
    // calendar container shared with the renderer. Never shift into local time.
    const stamp = new Date(Date.UTC(year, month, day, hour, minute, second));
    if (stamp.getUTCDate() !== day) fail(error);
    return stamp.toISOString();
  }

  function amount(raw, line, unit = 1, whole = false) {
    const s = raw.trim();
    if (!s) return 0;
    const n = Number(s) * unit;
    if (
      !/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s) ||
      !Number.isFinite(n) ||
      n >= 1e8 ||
      (whole && !Number.isInteger(n))
    ) {
      fail(
        'Check reps, distance and duration in record ' +
          line +
          '. Use nonnegative numbers with a decimal point and whole reps.',
      );
    }
    return n;
  }

  function parse(source) {
    if (typeof source !== 'string' || source.length > maxBytes) fail(limitMessage);
    const text = source.replace(/^\uFEFF/, '');
    const rows = records(text);
    const headers = rows.next().value?.map((c) => c.trim().toLowerCase());
    if (!headers || headers.some((h) => !h) || new Set(headers).size !== headers.length)
      fail(headerMessage);
    const columns = new Map(headers.map((name, i) => [name, i]));
    for (const h of ['title', 'start_time', 'exercise_title', 'set_type', 'reps', 'duration_seconds']) {
      if (!columns.has(h)) fail(headerMessage);
    }
    const miles = columns.has('distance_miles');
    if (miles === columns.has('distance_km')) fail(headerMessage);
    const workouts = new Map();
    let line = 1;
    for (const row of rows) {
      line++;
      if (row.length !== headers.length)
        fail('Record ' + line + ' has the wrong number of columns. Choose the original export.');
      const get = (name) => row[columns.get(name)];
      const start = date(get('start_time'), line);
      const title = get('exercise_title').trim();
      if (!title) fail('Missing exercise in record ' + line + '. Choose an unedited export.');
      const type = get('set_type').trim().toLowerCase().replace(/[ _-]/g, '');
      if (!['warmup', 'normal', 'dropset', 'failure', 'drop'].includes(type))
        fail('Unrecognized set type in record ' + line + '. Choose a Hevy workout export.');
      const set = {
        type,
        reps: amount(get('reps'), line, 1, true),
        duration_seconds: amount(get('duration_seconds'), line),
        distance_meters: amount(
          get(miles ? 'distance_miles' : 'distance_km'),
          line,
          miles ? 1609.344 : 1000,
        ),
      };
      const key = start + get('title');
      let workout = workouts.get(key);
      if (!workout) {
        workout = { start_time: start, exercises: [] };
        workouts.set(key, workout);
      }
      // Set indices restart for each exercise. Each exported row counts once.
      const prev = workout.exercises.at(-1);
      if (prev && prev.title === title) prev.sets.push(set);
      else workout.exercises.push({ title, sets: [set] });
    }
    if (!workouts.size) fail('No workout sets found. Choose Export Workouts in Hevy.');
    const recent = [...workouts.values()]
      .sort((a, b) => b.start_time.localeCompare(a.start_time))
      .slice(0, 10);
    return {
      editions: desk.compile(recent),
      total: workouts.size,
      miles,
      fictional: text.trim().replaceAll('\r\n', '\n') === sample.trim().replaceAll('\r\n', '\n'),
    };
  }

  async function read(file) {
    if (file.size > maxBytes) fail(limitMessage);
    let text;
    try {
      text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
    } catch {
      fail('This file could not be read as UTF-8. Choose the original CSV from Hevy.');
    }
    return parse(text);
  }

  // Deliberately fictional. Can be downloaded and reopened, even offline.
  const sample =
    [
      [
        'title',
        'start_time',
        'end_time',
        'description',
        'exercise_title',
        'superset_id',
        'exercise_notes',
        'set_index',
        'set_type',
        'weight_kg',
        'reps',
        'distance_km',
        'duration_seconds',
        'rpe',
      ],
      [
        'Lunch, break',
        '15 Dec 2026, 12:15',
        '15 Dec 2026, 12:45',
        '',
        'Run',
        '',
        '',
        0,
        'normal',
        '',
        '',
        4.2,
        1650,
        '',
      ],
      [
        'Press day',
        '22 Dec 2026, 09:05',
        '22 Dec 2026, 09:45',
        '',
        'Bench Press (Barbell)',
        '',
        '',
        0,
        'warmup',
        20,
        10,
        '',
        '',
        '',
      ],
      [
        'Press day',
        '22 Dec 2026, 09:05',
        '22 Dec 2026, 09:45',
        '',
        'Bench Press (Barbell)',
        '',
        '',
        1,
        'normal',
        45,
        8,
        '',
        '',
        '',
      ],
      [
        'Press day',
        '22 Dec 2026, 09:05',
        '22 Dec 2026, 09:45',
        '',
        'Bench Press (Barbell)',
        '',
        '',
        2,
        'normal',
        45,
        7,
        '',
        '',
        '',
      ],
      [
        'Press day',
        '22 Dec 2026, 09:05',
        '22 Dec 2026, 09:45',
        '',
        'Plank',
        '',
        '',
        0,
        'normal',
        '',
        '',
        '',
        40,
        '',
      ],
    ]
      .map((row) => row.map((value) => '"' + value + '"').join(','))
      .join('\r\n') + '\r\n';
  return { read, parse, FormatError, sample };
})();
if (typeof module !== 'undefined') module.exports = HevyCSV;
