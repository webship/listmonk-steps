'use strict';

// Public page step definitions: the public subscription form (the lists it offers, a subscription, its refusals), the
// answer pages of the site (the opt-in confirmation, "Confirmed", "Error"), and a subscriber's preferences page
// (unsubscribing from a list or from every mail). The mails themselves are read with the email pack
// (@webship-js/mailpit-steps): "an email to … with the subject "Confirm subscription" should arrive", "I follow the
// link "Confirm subscription" in the email".

const { When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/** The public subscription form, opened unless it is open. */
async function onForm(world) {
  const page = world.page;
  if (!/\/subscription\/form\/?$/.test(new URL(page.url() || 'about:blank', h.base(world)).pathname) || !(await page.locator('form input[name=email]').count())) {
    await page.goto(h.url(world, '/subscription/form'), { waitUntil: 'domcontentloaded' });
  }
  const form = page.locator('form').filter({ has: page.locator('input[name=email]') }).first();
  if (!(await h.until(() => form.isVisible(), h.WAIT.page))) throw h.failure(page, 'The site shows no public subscription form.', { hint: 'Settings › General › "Enable public subscription page" turns it on.' });
  return form;
}

/** The names of the lists the open form offers. */
async function offered(form) {
  return form.locator('input[name=l]').evaluateAll((boxes) => boxes.map((b) => {
    const label = b.labels && b.labels[0];
    return ((label ? label.textContent : b.closest('li').textContent) || '').replace(/\s+/g, ' ').trim();
  }));
}

/**
 * Open the site's public subscription form.
 *
 * Example #1: When I go to the public subscription form
 * Example #2: Given I am on the public subscription form
 * Example #3: And we go to the public subscription form
 * Example #4: When I go to the public subscription form
 * Example #5: Given we are on the public subscription form
 */
When(/^(?:(?:I am|we are) on|(?:I|we) go to) the public subscription form$/, async function () {
  await this.page.goto(h.url(this, '/subscription/form'), { waitUntil: 'domcontentloaded' });
  await onForm(this);
});

/**
 * Assert whether the public subscription form offers a mailing list (only public lists are offered).
 *
 * Example #1: Then the subscription form should offer the list "Opt-in list"
 * Example #2: Then the subscription form should not offer the list "Default list"
 * Example #3: And the subscription form should offer the list "Webship test News"
 * Example #4: But the subscription form should not offer the list "Webship test Staff"
 * Example #5: Then the subscription form should not offer the list "Webship test News"
 *
 * Fails with: The subscription form does not offer the list "Default list".
 * Hint: Only public lists are offered: When I make the mailing list "…" public
 */
Then(/^the subscription form should( not)? offer the list "([^"]*)"$/, async function (not, list) {
  const page = this.page;
  await page.goto(h.url(this, '/subscription/form'), { waitUntil: 'domcontentloaded' });
  const form = await onForm(this);
  const names = await offered(form);
  const has = names.some((n) => h.same(n, list));
  if (Boolean(not) === has) {
    throw h.failure(page, `The subscription form ${has ? 'offers' : 'does not offer'} the list "${list}".`, { found: h.quoted(names), hint: has ? 'A private list is not offered: When I make the mailing list "…" private' : 'Only public lists are offered: When I make the mailing list "…" public' });
  }
});

/**
 * Subscribe on the public subscription form: an email address, a name (or none, with "with no name"), and the lists
 * ticked (every other list unticked; "no list" unticks them all, for the refusal). The form answers with a new page.
 *
 * Example #1: When I subscribe "webship-optin-1@example.com" named "Webship Optin One" to the list "Opt-in list"
 * Example #2: When I subscribe "webship-optin-2@example.com" named "Webship Optin Two" to the lists "Opt-in list, Webship test News"
 * Example #3: And we subscribe "webship-optin-3@example.com" with no name to the list "Webship test News"
 * Example #4: When I subscribe "webship-optin-4@example.com" named "Webship Optin Four" to no list
 * Example #5: When I subscribe "webship-optin-5@example.com" with no name to the list "Opt-in list"
 */
When(/^(?:I|we) subscribe "([^"]*)" (?:named "([^"]*)"|with no name) to (?:the lists? "([^"]*)"|(no list))$/, async function (email, name, lists, none) {
  const page = this.page;
  const form = await onForm(this);
  const wanted = none ? [] : h.items(lists);
  const names = await offered(form);
  const missing = wanted.filter((w) => !names.some((n) => h.same(n, w)));
  if (missing.length) throw h.failure(page, `The subscription form does not offer ${h.quoted(missing)}.`, { found: h.quoted(names), hint: 'Only public lists are offered.' });
  await form.locator('input[name=email]').fill(email);
  await form.locator('input[name=name]').fill(name || '');
  const boxes = form.locator('input[name=l]');
  for (let i = 0; i < names.length; i += 1) {
    const on = wanted.some((w) => h.same(w, names[i]));
    if ((await boxes.nth(i).isChecked()) !== on) await boxes.nth(i).setChecked(on);
  }
  await Promise.all([page.waitForLoadState('domcontentloaded'), form.locator('button[type=submit]').click()]);
});

/** The heading and the text of the answer page of the site (its main area, without the header and the footer). */
async function answerPage(page) {
  return page.evaluate(() => {
    const h2 = document.querySelector('h2');
    const box = (h2 && h2.parentElement) || document.body;
    return { heading: h2 ? h2.textContent.replace(/\s+/g, ' ').trim() : '', text: box.innerText.replace(/\s+/g, ' ').trim() };
  });
}

/**
 * Assert the answer page of the site after a public form or link: its heading ("Subscribe", "Confirm", "Confirmed",
 * "Error") and, when the step gives it, its text.
 *
 * Example #1: Then the public page should say "An e-mail has been sent to you to confirm your subscription(s)."
 * Example #2: Then the public page "Confirmed" should say "Subscribed successfully."
 * Example #3: And the public page "Error" should say "No valid lists selected to subscribe."
 * Example #4: Then the public page "Confirm" should say "You have been added to the following lists"
 * Example #5: Then the public page "Manage preferences" should say "Uncheck lists to unsubscribe from them."
 *
 * Fails with: The page is "Error": "No valid lists selected to subscribe.", not "Confirmed".
 * Hint: The answer page has a heading and one line; a refusal's heading is "Error".
 */
Then(/^the public page(?: "([^"]*)")? should say "([^"]*)"$/, async function (heading, text) {
  const page = this.page;
  const ok = await h.until(async () => {
    const a = await answerPage(page);
    return (!heading || h.same(a.heading, heading)) && h.holds(a.text, text);
  }, h.WAIT.element);
  if (!ok) {
    const a = await answerPage(page);
    throw h.failure(page, `The page is "${a.heading}": "${a.text.slice(0, 200)}", not ${heading ? `"${heading}" with ` : ''}"${text}".`, { hint: 'The answer page has a heading and one line; a refusal\'s heading is "Error".' });
  }
});

/**
 * Confirm a subscription on the opt-in page a confirmation mail's link opens (its "Confirm subscription" button).
 *
 * Example #1: When I confirm the subscription
 * Example #2: When we confirm the subscription
 * Example #3: And I confirm the subscription
 * Example #4: Then I confirm the subscription
 * Example #5: When confirm the subscription
 *
 * Fails with: The page has no "Confirm subscription" button.
 * Hint: Open the link of the confirmation mail first: When I follow the link "Confirm subscription" in the email
 */
When(/^(?:I |we )*confirm the subscription$/, async function () {
  const page = this.page;
  const button = page.getByRole('button', { name: h.exactly('Confirm subscription') });
  if (!(await h.until(() => button.isVisible(), h.WAIT.element))) throw h.failure(page, 'The page has no "Confirm subscription" button.', { hint: 'Open the link of the confirmation mail first: When I follow the link "Confirm subscription" in the email' });
  await Promise.all([page.waitForLoadState('domcontentloaded'), button.click()]);
});

/**
 * On a subscriber's preferences page (a mail's "Unsubscribe" link), untick a list, or tick "Unsubscribe from all
 * future e-mails.", and save.
 *
 * Example #1: When I unsubscribe from the list "Opt-in list" on the preferences page
 * Example #2: When I unsubscribe from all mail on the preferences page
 * Example #3: And we unsubscribe from the list "Webship test News" on the preferences page
 * Example #4: When I unsubscribe from the list "Default list" on the preferences page
 * Example #5: When we unsubscribe from all mail on the preferences page
 *
 * Fails with: The preferences page does not list "Opt-in list".
 * Hint: Open it with a mail's "Unsubscribe" link: When I follow the link "Unsubscribe" in the email
 */
When(/^(?:I|we) unsubscribe from (?:the list "([^"]*)"|(all mail)) on the preferences page$/, async function (list, all) {
  const page = this.page;
  const form = page.locator('form').filter({ has: page.getByRole('checkbox', { name: 'Unsubscribe from all future e-mails.' }) }).first();
  if (!(await h.until(() => form.isVisible(), h.WAIT.page))) throw h.failure(page, 'This is not a preferences page.', { hint: 'Open it with a mail\'s "Unsubscribe" link: When I follow the link "Unsubscribe" in the email' });
  if (all) {
    await form.getByRole('checkbox', { name: 'Unsubscribe from all future e-mails.' }).check();
  } else {
    const box = form.getByRole('checkbox', { name: h.exactly(list) });
    if (!(await box.count())) throw h.failure(page, `The preferences page does not list "${list}".`, { found: h.quoted(await form.locator('ul li').allInnerTexts()), hint: 'It lists the lists the subscriber is on.' });
    await box.uncheck();
  }
  await Promise.all([page.waitForLoadState('domcontentloaded'), form.getByRole('button', { name: h.exactly('Save') }).click()]);
});
