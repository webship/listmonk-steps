'use strict';

// Subscriber step definitions: add a subscriber (its name, lists, attributes, status), search the subscribers, read a
// subscriber's subscriptions, attributes and status, blocklist a subscriber, delete one or all those a search found,
// and import subscribers from a CSV file.

const path = require('path');
const fs = require('fs');
const { When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/** Open the subscribers page unless it is open. */
async function onSubscribers(world) {
  if (!/\/admin\/subscribers\/?$/.test(new URL(world.page.url() || 'about:blank', h.base(world)).pathname)) await h.go(world, '/admin/subscribers');
  else await h.adminReady(world.page);
}

/** Search the subscribers and wait for the answer. */
async function search(world, text) {
  const page = world.page;
  await onSubscribers(world);
  const box = page.locator('[data-cy=search]');
  if ((await box.inputValue()) === text) return;
  const answer = page.waitForResponse((r) => /\/api\/subscribers\?/.test(r.url()) && r.request().method() === 'GET', { timeout: h.wait(world, 'request') }).catch(() => null);
  await box.fill(text);
  await box.press('Enter');
  await answer;
  await h.adminReady(page);
}

/** The row of a subscriber, by its email address (searched for first). */
async function subscriberRow(world, email) {
  await search(world, email);
  return h.rowNamed(world.page, 'E-mail', email, world);
}

/**
 * Add a subscriber through the "New" form of the subscribers page, with what the table gives: "Name", "Lists" (names,
 * comma separated), "Attributes" (a JSON map), "Status" ("Enabled" or "Blocklisted") and "Preconfirm" ("yes": no
 * opt-in mail, the subscriptions confirmed).
 *
 * Example #1: When I add the subscriber "webship-test-1@example.com" with:
 *               | Name       | Webship Test One                    |
 *               | Lists      | Default list                        |
 *               | Attributes | {"city": "Amman", "plan": "free"}   |
 * Example #2: When I add the subscriber "webship-test-2@example.com" with:
 *               | Name  | Webship Test Two |
 *               | Lists | Opt-in list      |
 * Example #3: And we add the subscriber "webship-test-3@example.com" with:
 *               | Name       | Webship Test Three |
 *               | Lists      | Webship test News  |
 *               | Preconfirm | yes                |
 * Example #4: When I add the subscriber "john@example.com" with:
 *               | Name | A second John |
 * Example #5: When I add the subscriber "webship-test-4@example.com" with:
 *               | Name   | Webship Test Four |
 *               | Status | Blocklisted       |
 */
When(/^(?:I|we) add the subscriber "([^"]*)" with:$/, async function (email, table) {
  const page = this.page;
  const data = Object.fromEntries(table.raw().map(([k, v]) => [h.fold(k).toLowerCase(), v]));
  await onSubscribers(this);
  await h.click(page.locator('[data-cy=btn-new]').first(), this);
  const m = await h.openModal(page, 'New subscriber', this);
  await m.getByRole('textbox', { name: 'E-mail' }).fill(email);
  if (data.name !== undefined) await m.getByRole('textbox', { name: 'Name' }).fill(data.name);
  if (data.status) await h.setField(page, m, 'Status', data.status, this);
  for (const list of h.items(data.lists)) await h.choose(page, m.getByRole('textbox', { name: 'Lists to subscribe to' }), list, this);
  if (/^(yes|on|true)$/i.test(data.preconfirm || '')) {
    const box = m.getByRole('checkbox', { name: 'Preconfirm subscriptions' });
    if (!(await box.isChecked())) await h.click(box.locator('xpath=..').locator('.check'), this);
  }
  if (data.attributes) await m.locator('textarea[name=attribs]').fill(data.attributes);
  const answer = page.waitForResponse((r) => /\/api\/subscribers$/.test(r.url()) && r.request().method() === 'POST', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(m.getByRole('button', { name: h.exactly('Save') }), this);
  await answer;
});

/**
 * Close the open form of the admin without saving it (its "Close" button), after a refusal.
 *
 * Example #1: When I close the form without saving
 * Example #2: When we close the form without saving
 * Example #3: And I close the form without saving
 * Example #4: Then I close the form without saving
 * Example #5: When close the form without saving
 */
When(/^(?:I |we )*close the form without saving$/, async function () {
  const page = this.page;
  const m = h.modal(page);
  if (!(await m.isVisible().catch(() => false))) throw h.failure(page, 'No form is open to close.', { hint: 'The form may have been saved and closed already.' });
  await h.click(m.getByRole('button', { name: h.exactly('Close') }), this);
  await h.until(async () => !(await m.isVisible().catch(() => false)), h.wait(this));
});

/**
 * Search the subscribers by email address or name with the search box of the subscribers page; an empty text shows
 * them all again.
 *
 * Example #1: When I search the subscribers for "webship-test"
 * Example #2: When I search the subscribers for "john@example.com"
 * Example #3: And we search the subscribers for "Anon"
 * Example #4: When I search the subscribers for ""
 * Example #5: When I search the subscribers for "webship-import"
 */
When(/^(?:I|we) search the subscribers for "([^"]*)"$/, async function (text) {
  await search(this, text);
});

/**
 * Assert whether the subscribers page shows a subscriber by email address (its first page, or what a search found).
 *
 * Example #1: Then the list of subscribers should show "webship-test-1@example.com"
 * Example #2: Then the list of subscribers should not show "webship-test-1@example.com"
 * Example #3: And the list of subscribers should show "john@example.com"
 * Example #4: And the list of subscribers should show "anon@example.com"
 * Example #5: But the list of subscribers should not show "webship-import-1@example.com"
 */
Then(/^the list of subscribers should( not)? show "([^"]*)"$/, async function (not, email) {
  await onSubscribers(this);
  await h.expectRow(this.page, 'E-mail', email, Boolean(not), this);
});

/**
 * Assert a subscriber's subscription to a list, as its row shows it: unconfirmed (waiting for the opt-in), confirmed
 * or unsubscribed; or that it is not on the list at all.
 *
 * Example #1: Then the subscriber "webship-test-1@example.com" should be unconfirmed on the list "Default list"
 * Example #2: Then the subscriber "webship-optin-1@example.com" should be confirmed on the list "Opt-in list"
 * Example #3: And the subscriber "webship-test-1@example.com" should be unsubscribed on the list "Default list"
 * Example #4: Then the subscriber "anon@example.com" should be unconfirmed on the list "Opt-in list"
 * Example #5: But the subscriber "john@example.com" should not be on the list "Opt-in list"
 *
 * Fails with: The subscriber "john@example.com" is "unconfirmed" on the list "Default list", not "confirmed".
 * Hint: Its row shows each list it is on, with the state of the subscription under the list's name.
 */
Then(/^the subscriber "([^"]*)" should (?:be (unconfirmed|confirmed|unsubscribed) on|(not) be on) the list "([^"]*)"$/, async function (email, state, not, list) {
  const page = this.page;
  const row = await subscriberRow(this, email);
  const read = async () => row.locator('td[data-label="E-mail"] .tags .tag').evaluateAll((tags) => tags.map((t) => ({
    list: (t.firstChild && t.querySelector('span') ? t.querySelector('span').childNodes[0].textContent : t.textContent).replace(/\s+/g, ' ').trim(),
    state: ['unconfirmed', 'confirmed', 'unsubscribed'].find((s) => t.classList.contains(s)) || '',
  })));
  const ok = await h.until(async () => {
    const tag = (await read()).find((t) => h.same(t.list, list));
    return not ? !tag : tag && tag.state === state;
  }, h.wait(this));
  if (!ok) {
    const tag = (await read()).find((t) => h.same(t.list, list));
    const message = not ? `The subscriber "${email}" is on the list "${list}" (${tag && tag.state}).`
      : tag ? `The subscriber "${email}" is "${tag.state}" on the list "${list}", not "${state}".` : `The subscriber "${email}" is not on the list "${list}".`;
    throw h.failure(page, message, { found: h.quoted((await read()).map((t) => `${t.list} ${t.state}`)), hint: 'Its row shows each list it is on, with the state of the subscription under the list\'s name.' });
  }
});

/**
 * Assert an attribute of a subscriber (its JSON map of attributes, read in its form, which is closed again).
 *
 * Example #1: Then the subscriber "webship-test-1@example.com" should have the attribute "city" set to "Amman"
 * Example #2: Then the subscriber "webship-import-2@example.com" should have the attribute "plan" set to "pro"
 * Example #3: And the subscriber "john@example.com" should have the attribute "city" set to "Bengaluru"
 * Example #4: Then the subscriber "webship-import-1@example.com" should have the attribute "city" set to "Amman"
 * Example #5: And the subscriber "webship-test-1@example.com" should have the attribute "plan" set to "free"
 *
 * Fails with: The subscriber "john@example.com" has the attribute "city" set to "Bengaluru", not "Amman".
 * Hint: The attributes are the JSON map at the foot of its form.
 */
Then(/^the subscriber "([^"]*)" should have the attribute "([^"]*)" set to "([^"]*)"$/, async function (email, key, value) {
  const page = this.page;
  const row = await subscriberRow(this, email);
  await h.click(row.locator('[data-cy=btn-edit]'), this);
  const m = await h.openModal(page, '', this);
  const text = await h.until(async () => m.locator('textarea[name=attribs]').evaluateAll((boxes) => (boxes[0] ? boxes[0].value : '')), h.wait(this));
  await h.click(m.getByRole('button', { name: h.exactly('Close') }), this);
  let attribs = {};
  try { attribs = JSON.parse(text || '{}'); } catch (e) { throw h.failure(page, `The attributes of "${email}" are no JSON map: ${text}`); }
  const got = attribs[key];
  if (got === undefined || String(got) !== value) {
    throw h.failure(page, got === undefined ? `The subscriber "${email}" has no attribute "${key}".` : `The subscriber "${email}" has the attribute "${key}" set to "${got}", not "${value}".`, { found: text, hint: 'The attributes are the JSON map at the foot of its form.' });
  }
});

/**
 * Blocklist a subscriber through its form (Status: Blocklisted): it is sent no more mail, and its subscriptions end.
 *
 * Example #1: When I blocklist the subscriber "webship-test-1@example.com"
 * Example #2: When we blocklist the subscriber "webship-test-2@example.com"
 * Example #3: And I blocklist the subscriber "webship-import-3@example.com"
 * Example #4: Then I blocklist the subscriber "webship-test-1@example.com"
 * Example #5: When I blocklist the subscriber "webship-optin-1@example.com"
 */
When(/^(?:I|we) blocklist the subscriber "([^"]*)"$/, async function (email) {
  const page = this.page;
  const row = await subscriberRow(this, email);
  await h.click(row.locator('[data-cy=btn-edit]'), this);
  const m = await h.openModal(page, '', this);
  await m.locator('select[name=status]').selectOption('blocklisted');
  const answer = page.waitForResponse((r) => /\/api\/subscribers\/\d+$/.test(r.url()) && r.request().method() === 'PUT', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(m.getByRole('button', { name: h.exactly('Save') }), this);
  await answer;
});

/**
 * Assert whether a subscriber is blocklisted (the "Blocklisted" mark of its row).
 *
 * Example #1: Then the subscriber "webship-test-1@example.com" should be blocklisted
 * Example #2: Then the subscriber "webship-test-1@example.com" should not be blocklisted
 * Example #3: And the subscriber "john@example.com" should not be blocklisted
 * Example #4: Then the subscriber "webship-import-3@example.com" should be blocklisted
 * Example #5: But the subscriber "anon@example.com" should not be blocklisted
 *
 * Fails with: The subscriber "john@example.com" is not blocklisted.
 * Hint: A blocklisted subscriber's row carries the mark "Blocklisted" beside its address.
 */
Then(/^the subscriber "([^"]*)" should( not)? be blocklisted$/, async function (email, not) {
  const page = this.page;
  const row = await subscriberRow(this, email);
  const ok = await h.until(async () => ((await row.locator('[data-cy=blocklisted]').count()) > 0) !== Boolean(not), h.wait(this));
  if (!ok) throw h.failure(page, `The subscriber "${email}" is ${not ? '' : 'not '}blocklisted.`, { hint: 'A blocklisted subscriber\'s row carries the mark "Blocklisted" beside its address.' });
});

/**
 * Delete a subscriber through its row's "Delete", answering "Ok".
 *
 * Example #1: When I delete the subscriber "webship-test-1@example.com"
 * Example #2: When we delete the subscriber "webship-test-2@example.com"
 * Example #3: And I delete the subscriber "webship-optin-1@example.com"
 * Example #4: Then I delete the subscriber "webship-test-3@example.com"
 * Example #5: When I delete the subscriber "webship-import-1@example.com"
 */
When(/^(?:I|we) delete the subscriber "([^"]*)"$/, async function (email) {
  const page = this.page;
  const row = await subscriberRow(this, email);
  await h.click(row.locator('[data-cy=btn-delete]'), this);
  const answer = page.waitForResponse((r) => /\/api\/subscribers\/\d+$/.test(r.url()) && r.request().method() === 'DELETE', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
});

/**
 * Delete every subscriber a search finds, all at once: the search, every row ticked, the bulk "Delete", "Ok".
 *
 * Example #1: When I delete the subscribers found for "webship-import"
 * Example #2: When we delete the subscribers found for "webship-test"
 * Example #3: And I delete the subscribers found for "webship-optin"
 * Example #4: Then I delete the subscribers found for "webship-import"
 * Example #5: When I delete the subscribers found for "@example.org"
 *
 * Fails with: The search for "webship-import" found no subscriber to delete.
 * Hint: The search looks in the email addresses and the names.
 */
When(/^(?:I|we) delete the subscribers found for "([^"]*)"$/, async function (text) {
  const page = this.page;
  if (!text.trim()) throw h.friendly({ message: 'The search to delete by is empty: it would delete every subscriber.', hint: 'Give a text that only the subscribers of the scenario have, such as "webship-import".' });
  await search(this, text);
  const rows = page.locator('tbody td[data-label="E-mail"]');
  if (!(await h.until(async () => (await rows.count()) > 0, h.wait(this)))) throw h.failure(page, `The search for "${text}" found no subscriber to delete.`, { hint: 'The search looks in the email addresses and the names.' });
  await h.click(page.locator('thead th.checkbox-cell .check'), this);
  await h.click(page.locator('[data-cy=btn-delete-subscribers]'), this);
  const answer = page.waitForResponse((r) => /\/api\/subscribers(\?|\/query)/.test(r.url()) && r.request().method() === 'DELETE', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
});

/**
 * Import subscribers from a CSV file (columns email, name, attributes) on the Import page, into a mailing list, as
 * unconfirmed (an opt-in mail is due) or confirmed subscriptions; wait until the import has finished. A path is read
 * from the project folder; a file name alone, from this pack's fixtures.
 *
 * Example #1: When I import the subscribers of "subscribers.csv" into the list "Default list"
 * Example #2: When I import the subscribers of "tests/fixtures/subscribers.csv" into the list "Default list" as confirmed
 * Example #3: And we import the subscribers of "subscribers.csv" into the list "Webship test News"
 * Example #4: When I import the subscribers of "subscribers.csv" into the list "Opt-in list" as unconfirmed
 * Example #5: When I import the subscribers of "tests/fixtures/subscribers.csv" into the list "Webship test Staff" as confirmed
 *
 * Fails with: The import did not finish: "failed".
 * Hint: The log under the progress bar says what went wrong (a column name, the delimiter, an address).
 */
When(/^(?:I|we) import the subscribers of "([^"]*)" into the list "([^"]*)"(?: as (unconfirmed|confirmed))?$/, async function (file, list, status) {
  const page = this.page;
  const candidates = [path.resolve(file), path.join(__dirname, '..', 'fixtures', path.basename(file))];
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw h.friendly({ message: `No file "${file}" to import.`, hint: `It was looked for at ${h.quoted(candidates)}.` });
  await h.go(this, '/admin/subscribers/import');
  // The page first asks the server for the state of the last import: an import that finished earlier leaves its
  // result on the page until "Done"; then the form shows.
  const done = page.locator('section.wrap.status').getByRole('button', { name: /Done\s*$/ });
  const upload = page.getByRole('button', { name: /Upload\s*$/ });
  const shown = await h.until(async () => ((await done.isVisible().catch(() => false)) ? 'done' : ((await upload.isVisible().catch(() => false)) ? 'form' : '')), h.wait(this, 'page'));
  if (shown === 'done') {
    await h.click(done, this);
    await h.until(() => upload.isVisible(), h.wait(this));
  }
  await page.getByRole('radio', { name: 'Subscribe', exact: true }).check({ force: true });
  await page.getByRole('radio', { name: status === 'confirmed' ? 'Confirmed' : 'Unconfirmed', exact: true }).check({ force: true });
  await h.choose(page, page.getByRole('textbox', { name: 'Lists to subscribe to.' }), list, this);
  await page.locator('input[type=file]').setInputFiles(found);
  await h.click(page.getByRole('button', { name: /Upload\s*$/ }), this);
  const state = page.locator('section.wrap.status .is-capitalized').first();
  const result = await h.until(async () => {
    const t = h.fold(await state.innerText().catch(() => ''));
    const records = /records/i.test(await page.locator('section.wrap.status').innerText().catch(() => ''));
    return /finished|failed|stopped/i.test(t) && records ? t : '';
  }, h.wait(this, 'page'));
  this.newsletterImport = { state: result, records: h.fold(await page.locator('section.wrap.status').innerText().catch(() => '')).match(/(\d+)\s*\/\s*(\d+)\s*records/i) };
  if (!/finished/i.test(result || '')) {
    const log = h.fold(await page.locator('.import-logs').innerText().catch(() => ''));
    throw h.failure(page, `The import did not finish: "${result || 'still running'}".`, { found: log, hint: 'The log under the progress bar says what went wrong (a column name, the delimiter, an address).' });
  }
});

/**
 * Assert how many records the last import read, as the Import page counts them ("3 / 3 records").
 *
 * Example #1: Then the import should have read "3 / 3" records
 * Example #2: Then the import should have read "100 / 100" records
 * Example #3: And the import should have read "3 / 3" records
 * Example #4: Then the import should have read "2 / 3" records
 * Example #5: And the import should have read "1 / 1" records
 *
 * Fails with: The import read "3 / 3" records, not "2 / 2".
 * Hint: The count is under the progress bar of the Import page.
 */
Then(/^the import should have read "(\d+) \/ (\d+)" records$/, async function (done, total) {
  const page = this.page;
  const m = h.fold(await page.locator('section.wrap.status').innerText().catch(() => '')).match(/(\d+)\s*\/\s*(\d+)\s*records/i);
  if (!m) throw h.failure(page, 'The Import page shows no count of records.', { hint: 'Import a file first: When I import the subscribers of "subscribers.csv" into the list "Default list"' });
  if (Number(m[1]) !== Number(done) || Number(m[2]) !== Number(total)) throw h.failure(page, `The import read "${m[1]} / ${m[2]}" records, not "${done} / ${total}".`, { hint: 'The count is under the progress bar of the Import page.' });
});
