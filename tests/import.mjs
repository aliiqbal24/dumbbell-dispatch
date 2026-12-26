import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// This exercise uses the same two buttons as a person with a downloaded file.
// It never opens a user's folders or submits a form. Only synthetic data enters.
export async function checkCsv(p, hosted) {
  const requests = [];
  const note = (req) => {
    if (/^https?:/.test(req.url())) requests.push(req.method() + ' ' + req.url());
  };
  await p.evaluate(() => document.fonts.ready);
  p.on('request', note);
  const panel = hosted ? '#csv-open' : '#connect';
  const mobile = async (label) => {
    await p.setViewportSize({ width: 320, height: 660 });
    assert(
      await p.evaluate(() => {
        const el = document.querySelector('dialog[open]') || document.documentElement;
        return el.scrollWidth <= el.clientWidth;
      }),
      label + ' reflow',
    );
    if (process.env.CSV_SHOTS && !hosted) {
      await p.screenshot({ path: process.env.CSV_SHOTS + '/' + label + '.png' });
    }
    await p.setViewportSize({ width: 1280, height: 900 });
  };
  await p.click(panel);
  await mobile('choose');
  const downloaded = p.waitForEvent('download');
  await p.click('#csv-example');
  const sample = await downloaded;
  assert.equal(sample.suggestedFilename(), 'Dispatch-sample.csv');
  const bytes = await readFile(await sample.path());
  const chooser = p.waitForEvent('filechooser');
  await p.click('#pick');
  await (await chooser).setFiles({ name: 'Dispatch-sample.csv', mimeType: 'text/csv', buffer: bytes });
  const badge = (name) => p.getByText(name, { exact: true }).waitFor();
  await badge('CSV demo');
  assert.equal(await p.locator('#archive option').count(), 2);
  assert.equal(await p.textContent('#reps'), '15');
  assert.equal(await p.textContent('#sets'), '3');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'archive');
  await mobile('csv-demo');
  await p.click('#why');
  await p.getByText('1 warm-up set excluded', { exact: false }).waitFor();
  await mobile('facts');
  await p.click('#close');
  await p.selectOption('#archive', '1');
  assert.match(await p.textContent('#caption'), /4,200 metres/);
  await p.click('#remix');
  assert.match(await p.textContent('#caption'), /4,200 metres/);

  const fields =
    'title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_lbs,reps,distance_miles,duration_seconds,rpe';
  const csv =
    fields +
    '\r\n"PRIVATE_LABEL","Oct 4, 2026, 11:59 PM","","Never echo, ""PRIVATE_NAME""\r\nPRIVATE_DESCRIPTION","Run",,"PRIVATE_NOTES",0,"normal",,,1.5,601,';
  const choose = async (value) =>
    p.setInputFiles('#csv-file', {
      name: 'PRIVATE_FILENAME.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(value),
    });
  await p.click('#csv-open');
  await choose(csv);
  await badge('CSV');
  assert.equal(await p.locator('#archive option').count(), 1);
  assert.match(await p.locator('#archive option').innerText(), /Oct 4, 2026 · Cardio · 23:59/);
  assert.match(await p.textContent('#caption'), /2,414 metres/);
  assert.equal(await p.textContent('#clock'), 'Independent satire · File time');
  await p.click('#why');
  await p.getByText('from miles to metres', { exact: false }).waitFor();
  assert.deepEqual(await p.locator('tbody td').allTextContents(), ['Cardio', '1', '0', '601', '2414']);
  assert.doesNotMatch(await p.content(), /PRIVATE_/);
  await p.click('#close');
  await p.click('#csv-open');
  await choose(csv + '\n"PRIVATE_UNTERMINATED');
  await p.getByText('inside a quoted field', { exact: false }).waitFor();
  assert.doesNotMatch(await p.content(), /PRIVATE_/);
  assert.equal(await p.inputValue('#csv-file'), '');
  assert.equal(await p.textContent('#sets'), '1');
  await mobile('error');
  await p.click('#close');
  await p.click(hosted ? '#clear' : '#clear-file');
  assert.equal(await p.textContent('#reps'), '98');
  assert.equal(await p.locator('#archive option').count(), 6);
  assert.equal(await p.textContent('#badge'), 'Sample');
  assert.equal(await p.textContent('#clock'), 'Independent satire · UTC');
  assert.doesNotMatch(await p.textContent('#notice'), /disconnect/);
  // Closing mid-read cannot later replace the issue or retain the file input.
  await p.click('#csv-open');
  await p.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      return new Promise((resolve) => {
        window.finishCsvRead = async () => {
          File.prototype.arrayBuffer = original;
          resolve(await original.call(this));
          delete window.finishCsvRead;
        };
      });
    };
  });
  await choose(csv);
  await p.getByText('Reading locally…').waitFor();
  await p.keyboard.press('Escape');
  await p.evaluate(() => window.finishCsvRead());
  assert.equal(await p.textContent('#badge'), 'Sample');
  assert.equal(await p.locator('#csv-file').count(), 0);
  if (hosted) assert.equal(await p.evaluate(() => localStorage.length + sessionStorage.length), 0);
  p.off('request', note);
  assert.deepEqual(requests, []);
  console.log(
    hosted ? 'Hosted' : 'Offline',
    'CSV download and re-open, miles, dates, mobile, empty file control, clear and cancellation passed with zero HTTP requests',
  );
}
