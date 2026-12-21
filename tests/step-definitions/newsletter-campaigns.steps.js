'use strict';

// Campaign and template step definitions: make a campaign for a list, write its content, choose its template, preview
// it, send a test, schedule and unschedule it, start it and wait until it is sent, read its state and its numbers,
// delete it; make, preview, set as default and delete a template.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/** Open the campaigns page unless it is open. */
async function onCampaigns(world) {
  if (!/\/admin\/campaigns\/?$/.test(new URL(world.page.url() || 'about:blank', h.base(world)).pathname)) await h.go(world, '/admin/campaigns');
  else await h.adminReady(world.page);
}

/** Open the templates page unless it is open. */
async function onTemplates(world) {
  if (!/\/admin\/campaigns\/templates\/?$/.test(new URL(world.page.url() || 'about:blank', h.base(world)).pathname)) await h.go(world, '/admin/campaigns/templates');
  else await h.adminReady(world.page);
}

/** Open a campaign's own page from the campaigns page, unless it is open. */
async function openCampaign(world, name) {
  const page = world.page;
  if (/\/admin\/campaigns\/\d+/.test(page.url()) && h.same((await page.locator('h4').allInnerTexts())[0], name)) return;
  await onCampaigns(world);
  const row = await h.rowNamed(page, 'Name', name, world);
  await h.click(row.locator('td[data-label=Name] a').first(), world);
  await page.waitForURL(/\/admin\/campaigns\/\d+/, { timeout: h.wait(world, 'page') });
  await h.adminReady(page);
  await h.until(async () => h.same((await page.locator('h4').allInnerTexts())[0], name), h.wait(world));
}

/** The campaign that is open (the one the last steps made or opened). */
async function currentCampaign(world) {
  const page = world.page;
  if (!/\/admin\/campaigns\/\d+/.test(page.url())) throw h.failure(page, 'No campaign is open.', { hint: 'Open one first: When I open the campaign "…"' });
  return h.fold(await page.locator('h4').first().innerText());
}

/** Open a tab of the campaign's page (Campaign, Content, Attributes, Archive). */
async function campaignTab(page, name, world) {
  const tab = page.getByRole('tab', { name: new RegExp(`${name}\\s*$`) });
  await h.click(tab, world);
  await h.until(async () => (await tab.getAttribute('aria-selected')) === 'true', h.wait(world));
  return page.getByRole('tabpanel', { name: new RegExp(`${name}\\s*$`) });
}

/** Save the campaign that is open ("Save changes"), and wait for the site's answer. */
async function saveCampaign(page, world) {
  const answer = page.waitForResponse((r) => /\/api\/campaigns\/\d+$/.test(r.url()) && r.request().method() === 'PUT', { timeout: h.wait(world, 'request') }).catch(() => null);
  await h.click(page.getByRole('button', { name: /Save changes/ }), world);
  const res = await answer;
  if (!res || !res.ok()) throw h.failure(page, 'The campaign was not saved.', { found: res ? `HTTP ${res.status()}` : 'no answer', hint: 'A red message at the top of the page names the field it refused.' });
}

/** Change the state of the open campaign with a button of its page ("Start campaign", …) and the "Ok" of its question. */
async function changeState(page, button, world) {
  const b = page.getByRole('button', { name: new RegExp(button) });
  if (!(await h.until(() => b.isVisible(), h.wait(world)))) {
    throw h.failure(page, `The campaign's page has no "${button}" button.`, { found: h.quoted(await page.locator('.buttons button, header button').allInnerTexts()), hint: 'A campaign offers "Schedule campaign" once its "Send later" date is saved, "Unschedule" once scheduled, "Start campaign" otherwise.' });
  }
  await h.click(b, world);
  const answer = page.waitForResponse((r) => /\/api\/campaigns\/\d+\/status$/.test(r.url()), { timeout: h.wait(world, 'request') }).catch(() => null);
  await h.confirmDialog(page, world);
  const res = await answer;
  if (!res || !res.ok()) throw h.failure(page, `"${button}" was refused.`, { found: res ? `HTTP ${res.status()} ${await res.text().catch(() => '')}` : 'no answer', hint: 'A red message at the top of the page says why.' });
}

/**
 * Make a campaign through "New" on the campaigns page: its name, subject and the list it is sent to; "Continue"
 * saves it as a draft and opens its content.
 *
 * Example #1: When I create the campaign "Webship test Spring news" with the subject "Spring news" for the list "Default list"
 * Example #2: When we create the campaign "Webship test Offers" with the subject "Our offers" for the list "Webship test News"
 * Example #3: And I create the campaign "Webship test Welcome" with the subject "Welcome, {{ .Subscriber.FirstName }}" for the list "Opt-in list"
 * Example #4: When I create the campaign "Webship test Digest" with the subject "Monthly digest" for the list "Default list"
 * Example #5: When I create the campaign "Webship test Notice" with the subject "A notice" for the list "Webship test Staff"
 */
When(/^(?:I|we) create the campaign "([^"]*)" with the subject "([^"]*)" for the list "([^"]*)"$/, async function (name, subject, list) {
  const page = this.page;
  await h.go(this, '/admin/campaigns/new');
  await page.locator('input[name=name]').fill(name);
  await page.locator('input[name=subject]').fill(subject);
  await h.choose(page, page.getByRole('textbox', { name: 'Lists to send to' }).first(), list, this);
  const answer = page.waitForResponse((r) => /\/api\/campaigns$/.test(r.url()) && r.request().method() === 'POST', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(page.getByRole('button', { name: h.exactly('Continue') }), this);
  const res = await answer;
  if (!res || !res.ok()) throw h.failure(page, `The campaign "${name}" was not made.`, { found: res ? `HTTP ${res.status()} ${await res.text().catch(() => '')}` : 'no answer', hint: 'A red message at the top of the page names the field it refused.' });
  await page.waitForURL(/\/admin\/campaigns\/\d+/, { timeout: h.wait(this, 'page') });
  await h.adminReady(page);
});

/**
 * Open a campaign's own page by its name, from the campaigns page.
 *
 * Example #1: When I open the campaign "Webship test Spring news"
 * Example #2: When we open the campaign "Test campaign"
 * Example #3: And I open the campaign "Webship test Offers"
 * Example #4: Given I open the campaign "Webship test Welcome"
 * Example #5: When I open the campaign "Webship test Digest"
 */
When(/^(?:I|we) open the campaign "([^"]*)"$/, async function (name) {
  await openCampaign(this, name);
});

/**
 * Write the content of the open campaign in Markdown (its format is switched to Markdown first) and save it. The
 * content may use the template expressions, such as {{ .Subscriber.FirstName }}.
 *
 * Example #1: When I write the campaign content "Hello {{ .Subscriber.FirstName }}, spring is here."
 * Example #2: When we write the campaign content "A made-up letter for the tests."
 * Example #3: And I write the campaign content "# Offers\n\nTwo made-up offers."
 * Example #4: When I write the campaign content "Hi {{ .Subscriber.Name }}"
 * Example #5: When I write the campaign content "Thank you for reading."
 */
When(/^(?:I|we) write the campaign content "([^"]*)"$/, async function (text) {
  const page = this.page;
  await currentCampaign(this);
  const panel = await campaignTab(page, 'Content', this);
  const format = h.field(panel, 'Format');
  if ((await format.inputValue()) !== 'markdown') {
    await format.selectOption('markdown');
    const dialog = page.locator('.dialog.modal.is-active');
    await h.ifShown(dialog, this, () => h.confirmDialog(page, this));
  }
  const editor = panel.locator('.cm-content').first();
  await h.until(() => editor.isVisible(), h.wait(this));
  await h.click(editor, this);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(text.replace(/\\n/g, '\n'));
  await saveCampaign(page, this);
});

/**
 * Choose the template of the open campaign (its Content tab) and save it.
 *
 * Example #1: When I choose the template "Default campaign template" for the campaign
 * Example #2: When we choose the template "Webship test Letter" for the campaign
 * Example #3: And I choose the template "Default archive template" for the campaign
 * Example #4: When I choose the template "Webship test Plain letter" for the campaign
 * Example #5: When I choose the template "Default campaign template" for the campaign
 */
When(/^(?:I|we) choose the template "([^"]*)" for the campaign$/, async function (template) {
  const page = this.page;
  await currentCampaign(this);
  const panel = await campaignTab(page, 'Content', this);
  await h.setField(page, panel, 'Template', template, this);
  await saveCampaign(page, this);
});

/**
 * Open the preview of the open campaign (the "Preview" of its Content tab), or of a template by its row's "Preview":
 * the mail as the site renders it, for a made-up subscriber.
 *
 * Example #1: When I preview the campaign
 * Example #2: When I preview the template "Webship test Letter"
 * Example #3: And we preview the campaign
 * Example #4: When I preview the template "Default campaign template"
 * Example #5: When I preview the template "Sample transactional template"
 */
When(/^(?:I|we) preview the (?:campaign|template "([^"]*)")$/, async function (template) {
  const page = this.page;
  if (template) {
    await onTemplates(this);
    const row = await h.rowNamed(page, 'Name', template, this);
    await h.click(row.getByRole('link', { name: h.exactly('Preview') }), this);
  } else {
    await currentCampaign(this);
    const panel = await campaignTab(page, 'Content', this);
    await h.click(panel.getByRole('button', { name: /Preview/ }), this);
  }
  const m = await h.openModal(page, '', this);
  await h.until(async () => h.fold((await m.frameLocator('iframe').locator('body').allInnerTexts()).join(' ')).length > 0, h.wait(this, 'request'));
});

/**
 * Assert what the open preview shows (the rendered mail, in its frame).
 *
 * Example #1: Then the mail preview should show "Hello Demo, spring is here."
 * Example #2: Then the mail preview should show "Unsubscribe"
 * Example #3: And the mail preview should not show "{{ .Subscriber.FirstName }}"
 * Example #4: Then the mail preview should show "Webship letter"
 * Example #5: But the mail preview should not show "Lorem ipsum"
 *
 * Fails with: The preview does not show "Hello Demo".
 * Hint: The preview renders the mail for a made-up subscriber ("Demo Subscriber"); open it first: When I preview the campaign
 */
Then(/^the mail preview should( not)? show "([^"]*)"$/, async function (not, text) {
  const page = this.page;
  const m = h.modal(page);
  if (!(await m.isVisible().catch(() => false))) throw h.failure(page, 'No preview is open.', { hint: 'Open it first: When I preview the campaign' });
  const read = async () => h.fold(await m.frameLocator('iframe').locator('body').innerText().catch(() => ''));
  const ok = await h.until(async () => h.holds(await read(), text) !== Boolean(not), h.wait(this));
  if (!ok) throw h.failure(page, `The preview ${not ? 'shows' : 'does not show'} "${text}".`, { found: (await read()).slice(0, 300), hint: 'The preview renders the mail for a made-up subscriber ("Demo Subscriber"); open it first: When I preview the campaign' });
});

/**
 * Close the open preview.
 *
 * Example #1: When I close the mail preview
 * Example #2: When we close the mail preview
 * Example #3: And I close the mail preview
 * Example #4: Then I close the mail preview
 * Example #5: When close the mail preview
 */
When(/^(?:I |we )*close the mail preview$/, async function () {
  const page = this.page;
  const m = h.modal(page);
  await h.click(m.getByRole('button', { name: h.exactly('Close') }), this);
  await h.until(async () => !(await m.isVisible().catch(() => false)), h.wait(this));
});

/**
 * Send a test of the open campaign to subscribers by email address (the "Send test" of its Campaign tab). The site
 * sends a test only to addresses of its subscribers; wait for its answer.
 *
 * Example #1: When I send a test of the campaign to "john@example.com"
 * Example #2: When we send a test of the campaign to "anon@example.com"
 * Example #3: And I send a test of the campaign to "john@example.com, anon@example.com"
 * Example #4: When I send a test of the campaign to "webship-nobody@example.com"
 * Example #5: When I send a test of the campaign to "webship-test-1@example.com"
 */
When(/^(?:I|we) send a test of the campaign to "([^"]*)"$/, async function (to) {
  const page = this.page;
  await currentCampaign(this);
  const panel = await campaignTab(page, 'Campaign', this);
  const box = panel.getByPlaceholder('E-mails');
  const chips = panel.locator('.taginput-container .tag .delete');
  // The addresses of an earlier test, removed one by one: each click waits until that chip has gone.
  for (let left = await chips.count(); left > 0; left -= 1) {
    await h.click(chips.first(), this);
    await h.until(async () => (await chips.count()) < left, h.wait(this));
  }
  for (const address of h.items(to)) { await box.fill(address); await box.press('Enter'); }
  const answer = page.waitForResponse((r) => /\/api\/campaigns\/\d+\/test$/.test(r.url()), { timeout: h.wait(this, 'send') }).catch(() => null);
  await h.click(panel.getByRole('button', { name: /Send\s*$/ }), this);
  await answer;
});

/**
 * Schedule the open campaign: "Send later" on, its date and time typed ("YYYY-MM-DD HH:mm", the browser's time zone),
 * saved, then "Schedule campaign" and "Ok".
 *
 * Example #1: When I schedule the campaign for "2030-12-25 10:00"
 * Example #2: When we schedule the campaign for "2031-01-01 08:30"
 * Example #3: And I schedule the campaign for "2030-06-01 12:00"
 * Example #4: When I schedule the campaign for "2032-02-29 09:15"
 * Example #5: When I schedule the campaign for "2030-12-31 23:00"
 */
When(/^(?:I|we) schedule the campaign for "(\d{4}-\d{2}-\d{2} \d{2}:\d{2})"$/, async function (when) {
  const page = this.page;
  await currentCampaign(this);
  const panel = await campaignTab(page, 'Campaign', this);
  const later = panel.locator('[data-cy=btn-send-later] input[type=checkbox]');
  if (!(await later.isChecked())) await h.click(panel.locator('[data-cy=btn-send-later] .switch .check'), this);
  const date = page.locator('[data-cy=send_at] input').first();
  await h.until(() => date.isVisible(), h.wait(this));
  await h.click(date, this);
  await date.fill(when);
  await page.keyboard.press('Escape');
  await h.click(page.locator('h4').first(), this);
  await saveCampaign(page, this);
  await changeState(page, 'Schedule campaign', this);
});

/**
 * Take the schedule off a scheduled campaign ("Unschedule" on its page, "Ok"): it is a draft again, and its "Send
 * later" is turned off and saved.
 *
 * Example #1: When I unschedule the campaign "Webship test Spring news"
 * Example #2: When we unschedule the campaign "Webship test Offers"
 * Example #3: And I unschedule the campaign "Webship test Digest"
 * Example #4: Then I unschedule the campaign "Webship test Welcome"
 * Example #5: When I unschedule the campaign "Webship test Notice"
 */
When(/^(?:I|we) unschedule the campaign "([^"]*)"$/, async function (name) {
  const page = this.page;
  await openCampaign(this, name);
  await changeState(page, 'Unschedule', this);
  await h.until(async () => page.getByRole('button', { name: /Schedule campaign|Start campaign/ }).isVisible(), h.wait(this));
  const panel = await campaignTab(page, 'Campaign', this);
  const later = panel.locator('[data-cy=btn-send-later] input[type=checkbox]');
  if (await later.isChecked()) {
    await h.click(panel.locator('[data-cy=btn-send-later] .switch .check'), this);
    await saveCampaign(page, this);
  }
});

/**
 * Start a campaign ("Start campaign" on its page, "Ok"): the site sends it to its lists now.
 *
 * Example #1: When I start the campaign "Webship test Spring news"
 * Example #2: When we start the campaign "Webship test Offers"
 * Example #3: And I start the campaign "Webship test Digest"
 * Example #4: Then I start the campaign "Webship test Welcome"
 * Example #5: When I start the campaign "Webship test Notice"
 */
When(/^(?:I|we) start the campaign "([^"]*)"$/, async function (name) {
  await openCampaign(this, name);
  await changeState(this.page, 'Start campaign', this);
});

/** The state and the numbers of a campaign, read in its row of the campaigns page. */
async function campaignRow(world, name) {
  const page = world.page;
  await onCampaigns(world);
  const row = await h.rowNamed(page, 'Name', name, world);
  return {
    row,
    state: async () => h.fold(await row.locator('td[data-label=Status] .tag').first().innerText().catch(() => '')),
    stat: async (label) => {
      const pairs = await row.locator('td[data-label=Stats] p').evaluateAll((ps) => ps.map((p) => [
        ((p.querySelector('label') || {}).textContent || '').trim(), ((p.querySelector('span') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
      ]));
      const pair = pairs.find(([l]) => h.same(l, label));
      return pair ? pair[1] : undefined;
    },
  };
}

/**
 * Assert the state of a campaign in its row of the campaigns page (draft, scheduled, running, paused, finished,
 * cancelled). The page follows a running campaign by itself; the step waits up to 40 seconds for the state.
 *
 * Example #1: Then the campaign "Webship test Spring news" should be finished
 * Example #2: Then the campaign "Webship test Spring news" should be scheduled
 * Example #3: And the campaign "Test campaign" should be draft
 * Example #4: Then the campaign "Webship test Offers" should be running
 * Example #5: And the campaign "Webship test Digest" should be cancelled
 *
 * Fails with: The campaign "Test campaign" is "Draft", not "finished".
 * Hint: A started campaign runs until every subscriber of its lists has it; a scheduled one waits for its date.
 */
Then(/^the campaign "([^"]*)" should be (draft|scheduled|running|paused|finished|cancelled)$/, async function (name, state) {
  // The campaigns page follows a running campaign by itself, but not always to its end: read the page again every
  // few seconds while the state is not the one asked for.
  let c = await campaignRow(this, name);
  let last = Date.now();
  const ok = await h.until(async () => {
    if (h.same(await c.state(), state)) return true;
    if (Date.now() - last > h.wait(this, 'refresh')) { last = Date.now(); await h.go(this, '/admin/campaigns'); c = await campaignRow(this, name); }
    return false;
  }, h.wait(this, 'send'));
  if (!ok) throw h.failure(this.page, `The campaign "${name}" is "${await c.state()}", not "${state}".`, { hint: 'A started campaign runs until every subscriber of its lists has it; a scheduled one waits for its date.' });
});

/**
 * Assert a number of a campaign in its row of the campaigns page: "Views", "Clicks", "Sent" (sent / to send, such as
 * "1 / 1") or "Bounces".
 *
 * Example #1: Then the "Sent" count of the campaign "Webship test Spring news" should be "1 / 1"
 * Example #2: Then the "Views" count of the campaign "Webship test Spring news" should be "0"
 * Example #3: And the "Clicks" count of the campaign "Webship test Spring news" should be "0"
 * Example #4: And the "Bounces" count of the campaign "Test campaign" should be "0"
 * Example #5: Then the "Sent" count of the campaign "Test campaign" should be "0 / 0"
 *
 * Fails with: The "Sent" count of the campaign "Test campaign" is "0 / 0", not "1 / 1".
 * Hint: The numbers are in the Stats column of its row; "Sent" counts up while the campaign runs.
 */
Then(/^the "(Views|Clicks|Sent|Bounces)" count of the campaign "([^"]*)" should be "([^"]*)"$/, async function (label, name, value) {
  let c = await campaignRow(this, name);
  let last = Date.now();
  const ok = await h.until(async () => {
    if (h.fold(await c.stat(label)) === h.fold(value)) return true;
    if (Date.now() - last > h.wait(this, 'refresh')) { last = Date.now(); await h.go(this, '/admin/campaigns'); c = await campaignRow(this, name); }
    return false;
  }, h.wait(this, 'send'));
  if (!ok) throw h.failure(this.page, `The "${label}" count of the campaign "${name}" is "${await c.stat(label)}", not "${value}".`, { hint: 'The numbers are in the Stats column of its row; "Sent" counts up while the campaign runs.' });
});

/**
 * Assert whether the campaigns page shows a campaign (its first page).
 *
 * Example #1: Then the list of campaigns should show "Webship test Spring news"
 * Example #2: Then the list of campaigns should not show "Webship test Spring news"
 * Example #3: And the list of campaigns should show "Test campaign"
 * Example #4: But the list of campaigns should not show "Webship test Offers"
 * Example #5: And the list of campaigns should show "Webship test Digest"
 */
Then(/^the list of campaigns should( not)? show "([^"]*)"$/, async function (not, name) {
  await onCampaigns(this);
  await h.expectRow(this.page, 'Name', name, Boolean(not), this);
});

/**
 * Delete a campaign through its row's "Delete" on the campaigns page, answering "Ok".
 *
 * Example #1: When I delete the campaign "Webship test Spring news"
 * Example #2: When we delete the campaign "Webship test Offers"
 * Example #3: And I delete the campaign "Webship test Digest"
 * Example #4: Then I delete the campaign "Webship test Welcome"
 * Example #5: When I delete the campaign "Webship test Notice"
 */
When(/^(?:I|we) delete the campaign "([^"]*)"$/, async function (name) {
  const page = this.page;
  await h.go(this, '/admin/campaigns');
  const row = await h.rowNamed(page, 'Name', name, this);
  await h.click(row.getByRole('link', { name: h.exactly('Delete') }), this);
  const answer = page.waitForResponse((r) => /\/api\/campaigns\/\d+$/.test(r.url()) && r.request().method() === 'DELETE', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
});

/**
 * Make a mail template through "New" on the templates page: a campaign template (raw HTML, with the placeholder
 * {{ template "content" . }} where a campaign's content goes) or a transactional one, its HTML given as a doc string.
 *
 * Example #1: When I create the campaign template "Webship test Letter" with the HTML:
 *               """
 *               <html><body><h1>Webship letter</h1>{{ template "content" . }}</body></html>
 *               """
 * Example #2: When we create the campaign template "Webship test Broken" with the HTML:
 *               """
 *               <p>No placeholder</p>
 *               """
 * Example #3: And I create the transactional template "Webship test Receipt" with the HTML:
 *               """
 *               <p>Order {{ .Tx.Data.order }}</p>
 *               """
 * Example #4: When I create the campaign template "Webship test Plain letter" with the HTML:
 *               """
 *               <div>{{ template "content" . }}</div>
 *               """
 * Example #5: When I create the transactional template "Webship test Notice" with the HTML:
 *               """
 *               <p>A made-up notice</p>
 *               """
 */
When(/^(?:I|we) create the (campaign|transactional) template "([^"]*)" with the HTML:$/, async function (kind, name, html) {
  const page = this.page;
  await onTemplates(this);
  await h.click(page.locator('[data-cy=btn-new]').or(page.getByRole('button', { name: /New/ })).first(), this);
  const m = await h.openModal(page, 'New template', this);
  await m.getByRole('textbox', { name: 'Name' }).fill(name);
  await h.setField(page, m, 'Type', kind === 'campaign' ? 'Campaign / HTML' : 'Transactional', this);
  if (kind === 'transactional') {
    const subject = m.locator('input[name=subject]');
    if (await subject.count()) await subject.fill(name);
  }
  const editor = m.locator('.cm-content').first();
  await h.click(editor, this);
  await page.keyboard.press('ControlOrMeta+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(html);
  const answer = page.waitForResponse((r) => /\/api\/templates$/.test(r.url()) && r.request().method() === 'POST', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(m.getByRole('button', { name: h.exactly('Save') }), this);
  await answer;
});

/**
 * Assert whether the templates page shows a template.
 *
 * Example #1: Then the list of templates should show "Webship test Letter"
 * Example #2: Then the list of templates should not show "Webship test Letter"
 * Example #3: And the list of templates should show "Default campaign template"
 * Example #4: But the list of templates should not show "Webship test Broken"
 * Example #5: And the list of templates should show "Sample transactional template"
 */
Then(/^the list of templates should( not)? show "([^"]*)"$/, async function (not, name) {
  await onTemplates(this);
  await h.expectRow(this.page, 'Name', name, Boolean(not), this);
});

/**
 * Assert the type of a template in its row ("Campaign / HTML", "Campaign / Visual" or "Transactional").
 *
 * Example #1: Then the template "Webship test Letter" should be of the type "Campaign / HTML"
 * Example #2: Then the template "Sample transactional template" should be of the type "Transactional"
 * Example #3: And the template "Default campaign template" should be of the type "Campaign / HTML"
 * Example #4: And the template "Webship test Receipt" should be of the type "Transactional"
 * Example #5: Then the template "Sample visual template" should be of the type "Campaign / Visual"
 *
 * Fails with: The template "Default campaign template" is of the type "Campaign / HTML", not "Transactional".
 * Hint: The Type column of its row shows it.
 */
Then(/^the template "([^"]*)" should be of the type "([^"]*)"$/, async function (name, type) {
  await onTemplates(this);
  const row = await h.rowNamed(this.page, 'Name', name, this);
  const got = h.fold(await row.locator('td[data-label=Type]').innerText());
  if (!h.same(got, type)) throw h.failure(this.page, `The template "${name}" is of the type "${got}", not "${type}".`, { hint: 'The Type column of its row shows it.' });
});

/**
 * Make a template the default for new campaigns (its row's "Set default", "Ok").
 *
 * Example #1: When I make the template "Webship test Letter" the default
 * Example #2: When I make the template "Default campaign template" the default
 * Example #3: And we make the template "Webship test Letter" the default
 * Example #4: Then I make the template "Default campaign template" the default
 * Example #5: When I make the template "Webship test Plain letter" the default
 */
When(/^(?:I|we) make the template "([^"]*)" the default$/, async function (name) {
  const page = this.page;
  await onTemplates(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  const link = row.getByRole('link', { name: h.exactly('Set default') });
  if (!(await link.count())) return; // It is the default already: its row offers no "Set default".
  await h.click(link, this);
  const answer = page.waitForResponse((r) => /\/api\/templates\/\d+\/default$/.test(r.url()), { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
  await h.adminReady(page);
});

/**
 * Assert whether a template is the default for new campaigns (the "Default" mark of its row).
 *
 * Example #1: Then the template "Webship test Letter" should be the default
 * Example #2: Then the template "Default campaign template" should be the default
 * Example #3: And the template "Webship test Letter" should not be the default
 * Example #4: But the template "Default archive template" should not be the default
 * Example #5: And the template "Default campaign template" should not be the default
 *
 * Fails with: The template "Webship test Letter" is not the default.
 * Hint: The default template's row carries the mark "Default" beside its name.
 */
Then(/^the template "([^"]*)" should( not)? be the default$/, async function (name, not) {
  const page = this.page;
  await onTemplates(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  const read = async () => (await row.locator('td[data-label=Name] .tag').allInnerTexts()).some((t) => h.same(t, 'Default'));
  const ok = await h.until(async () => (await read()) !== Boolean(not), h.wait(this));
  if (!ok) throw h.failure(page, `The template "${name}" is ${not ? '' : 'not '}the default.`, { hint: 'The default template\'s row carries the mark "Default" beside its name.' });
});

/**
 * Delete a template through its row's "Delete" on the templates page, answering "Ok" (the default has none).
 *
 * Example #1: When I delete the template "Webship test Letter"
 * Example #2: When we delete the template "Webship test Receipt"
 * Example #3: And I delete the template "Webship test Plain letter"
 * Example #4: Then I delete the template "Webship test Notice"
 * Example #5: When I delete the template "Webship test Broken"
 */
When(/^(?:I|we) delete the template "([^"]*)"$/, async function (name) {
  const page = this.page;
  await onTemplates(this);
  const row = await h.rowNamed(page, 'Name', name, this);
  const del = row.getByRole('link', { name: h.exactly('Delete') });
  if (!(await del.count())) throw h.failure(page, `The template "${name}" offers no "Delete".`, { hint: 'The default template cannot be deleted: make another one the default first.' });
  await h.click(del, this);
  const answer = page.waitForResponse((r) => /\/api\/templates\/\d+$/.test(r.url()) && r.request().method() === 'DELETE', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
});
