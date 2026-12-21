'use strict';

// Mailing list step definitions: make a list (public or private, single or double opt-in, its tags and description),
// change it, search the lists, read a list's type, opt-in and count of subscribers, and delete it.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/** Open the lists page unless it is open. */
async function onLists(world) {
  if (!/\/admin\/lists\/?$/.test(new URL(world.page.url() || 'about:blank', h.base(world)).pathname)) await h.go(world, '/admin/lists');
  else await h.adminReady(world.page);
}

/** Wait for the answer of a save of a list. */
function listSaved(page, method, world) {
  return page.waitForResponse((r) => /\/api\/lists(\/\d+)?$/.test(r.url()) && r.request().method() === method, { timeout: h.wait(world, 'request') }).catch(() => null);
}

/**
 * Make a mailing list through the "New" form of the lists page: public (on the public subscription form) or private,
 * single or double opt-in (a double opt-in list mails each new subscriber a confirmation link), with tags and a
 * description when the step gives them.
 *
 * Example #1: When I create the public double opt-in mailing list "Webship test News"
 * Example #2: When I create the private single opt-in mailing list "Webship test Staff"
 * Example #3: When I create the public single opt-in mailing list "Webship test Offers" tagged "webship, offers"
 * Example #4: And we create the private double opt-in mailing list "Webship test Beta" tagged "beta" described as "Made-up testers"
 * Example #5: When I create the public double opt-in mailing list "Webship test Weekly" described as "A made-up weekly letter"
 */
When(/^(?:I|we) create the (public|private) (single|double) opt-in mailing list "([^"]*)"(?: tagged "([^"]*)")?(?: described as "([^"]*)")?$/, async function (type, optin, name, tags, description) {
  const page = this.page;
  await onLists(this);
  await h.click(page.locator('[data-cy=btn-new]').first(), this);
  const m = await h.openModal(page, 'New list', this);
  await m.locator('input[name=name]').fill(name);
  await m.locator('select[name=type]').selectOption(type);
  await m.locator('select[name=optin]').selectOption(optin);
  for (const tag of h.items(tags)) {
    await m.locator('input[name=tags]').fill(tag);
    await m.locator('input[name=tags]').press('Enter');
  }
  if (description) await m.locator('textarea[name=description]').fill(description);
  const answer = listSaved(page, 'POST', this);
  await h.click(m.locator('[data-cy=btn-save]'), this);
  await answer;
});

/**
 * Change a mailing list through its "Edit" form: make it public or private, or single or double opt-in.
 *
 * Example #1: When I make the mailing list "Webship test News" private
 * Example #2: When I make the mailing list "Webship test News" public
 * Example #3: And I make the mailing list "Webship test News" single opt-in
 * Example #4: When we make the mailing list "Webship test Staff" double opt-in
 * Example #5: When I make the mailing list "Webship test Offers" private
 */
When(/^(?:I|we) make the mailing list "([^"]*)" (public|private|single opt-in|double opt-in)$/, async function (name, what) {
  const page = this.page;
  await onLists(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  await h.click(row.locator('[data-cy=btn-edit]'), this);
  const m = await h.openModal(page, '', this);
  if (/opt-in/.test(what)) await m.locator('select[name=optin]').selectOption(what.split(' ')[0]);
  else await m.locator('select[name=type]').selectOption(what);
  const answer = listSaved(page, 'PUT', this);
  await h.click(m.locator('[data-cy=btn-save]'), this);
  await answer;
});

/**
 * Assert whether the lists page shows a mailing list (its first page, or what a search found).
 *
 * Example #1: Then the list of mailing lists should show "Webship test News"
 * Example #2: Then the list of mailing lists should not show "Webship test News"
 * Example #3: And the list of mailing lists should show "Default list"
 * Example #4: And the list of mailing lists should show "Opt-in list"
 * Example #5: But the list of mailing lists should not show "Webship test Staff"
 */
Then(/^the list of mailing lists should( not)? show "([^"]*)"$/, async function (not, name) {
  await onLists(this);
  await h.expectRow(this.page, 'Name', name, Boolean(not), this);
});

/**
 * Search the mailing lists by name with the search box of the lists page; an empty text shows them all again.
 *
 * Example #1: When I search the mailing lists for "Webship test"
 * Example #2: When I search the mailing lists for "Opt-in"
 * Example #3: And we search the mailing lists for "News"
 * Example #4: When I search the mailing lists for ""
 * Example #5: When I search the mailing lists for "Default list"
 */
When(/^(?:I|we) search the mailing lists for "([^"]*)"$/, async function (text) {
  const page = this.page;
  await onLists(this);
  const box = page.locator('input[name=query]').first();
  const answer = page.waitForResponse((r) => /\/api\/lists\?/.test(r.url()) && r.request().method() === 'GET', { timeout: h.wait(this, 'request') }).catch(() => null);
  await box.fill(text);
  await box.press('Enter');
  await answer;
  await h.adminReady(page);
});

/**
 * Assert the type (public or private) or the opt-in (single or double) a mailing list shows in its row.
 *
 * Example #1: Then the mailing list "Webship test News" should be public
 * Example #2: Then the mailing list "Webship test News" should be double opt-in
 * Example #3: And the mailing list "Default list" should be private
 * Example #4: And the mailing list "Default list" should be single opt-in
 * Example #5: Then the mailing list "Opt-in list" should be double opt-in
 *
 * Fails with: The mailing list "Default list" is "Private Single opt-in", not public.
 * Hint: The Type column of its row shows its type and its opt-in.
 */
Then(/^the mailing list "([^"]*)" should be (public|private|single opt-in|double opt-in)$/, async function (name, what) {
  const page = this.page;
  await onLists(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  const cy = /opt-in/.test(what) ? `optin-${what.split(' ')[0]}` : `type-${what}`;
  const ok = await h.until(async () => (await row.locator(`td[data-label=Type] [data-cy="${cy}"]`).count()) > 0, h.wait(this));
  if (!ok) {
    const shown = h.fold(await row.locator('td[data-label=Type] .tags').innerText().catch(() => ''));
    throw h.failure(page, `The mailing list "${name}" is "${shown}", not ${what}.`, { hint: 'The Type column of its row shows its type and its opt-in.' });
  }
});

/**
 * Assert how many subscribers a mailing list has (the Subscribers column of its row).
 *
 * Example #1: Then the mailing list "Webship test News" should have 0 subscribers
 * Example #2: Then the mailing list "Default list" should have 1 subscriber
 * Example #3: And the mailing list "Webship test News" should have 3 subscribers
 * Example #4: And the mailing list "Opt-in list" should have 1 subscriber
 * Example #5: Then the mailing list "Webship test Staff" should have 2 subscribers
 *
 * Fails with: The mailing list "Default list" has 1 subscriber(s), not 3.
 * Hint: The count is the number in the Subscribers column; the page may need to be opened again after a change.
 */
Then(/^the mailing list "([^"]*)" should have (\d+) subscribers?$/, async function (name, n) {
  const page = this.page;
  await h.go(this, '/admin/lists');
  const row = await h.rowNamed(page, 'Name', name, this);
  const read = async () => Number((h.fold(await row.locator('td[data-label=Subscribers]').innerText()).match(/\d+/) || [NaN])[0]);
  const ok = await h.until(async () => (await read()) === Number(n), h.wait(this));
  if (!ok) throw h.failure(page, `The mailing list "${name}" has ${await read()} subscriber(s), not ${n}.`, { hint: 'The count is the number in the Subscribers column; the page may need to be opened again after a change.' });
});

/**
 * Delete a mailing list through its row's "Delete", answering "Ok" (its subscribers stay).
 *
 * Example #1: When I delete the mailing list "Webship test News"
 * Example #2: When we delete the mailing list "Webship test Staff"
 * Example #3: And I delete the mailing list "Webship test Offers"
 * Example #4: Then I delete the mailing list "Webship test Beta"
 * Example #5: When I delete the mailing list "Webship test Weekly"
 */
When(/^(?:I|we) delete the mailing list "([^"]*)"$/, async function (name) {
  const page = this.page;
  await onLists(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  await h.click(row.locator('[data-cy=btn-delete]'), this);
  const answer = listSaved(page, 'DELETE', this);
  await h.confirmDialog(page, this);
  await answer;
});
