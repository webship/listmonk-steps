'use strict';

// Admin step definitions: the pages of the admin by their menu names, their headings and counts, the messages that
// answer a save, the settings (their tabs, fields, the mail servers and their test), the users and the user roles.

const { When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/**
 * Open a page of the admin by the name its side menu gives it, and wait until the page has drawn what it lists.
 *
 * Example #1: When I go to the "All lists" page of the admin
 * Example #2: When I go to the "Import" page of the admin
 * Example #3: And we go to the "User roles" page of the admin
 * Example #4: Given I am on the "Templates" page of the admin
 * Example #5: When I go to the "Settings" page of the admin
 */
When(/^(?:(?:I am|we are) on|(?:I|we) go to) the "([^"]*)" page of the admin$/, async function (name) {
  await h.go(this, h.adminPath(name));
});

/**
 * Assert the heading of the admin page, without the count it carries ("Lists (2)" is "Lists").
 *
 * Example #1: Then the admin page should be titled "Lists"
 * Example #2: Then the admin page should be titled "Import subscribers"
 * Example #3: And the admin page should be titled "User roles"
 * Example #4: Then the admin page should be titled "Templates"
 * Example #5: And the admin page should be titled "Campaigns"
 *
 * Fails with: The admin page is titled "Lists", not "Campaigns".
 * Hint: The heading is the page's first one, above what it lists.
 */
Then(/^the admin page should be titled "([^"]*)"$/, async function (title) {
  const page = this.page;
  const got = await h.until(async () => { const t = await h.headingOf(page); return h.same(t.text, title) ? t : null; }, h.wait(this));
  if (!got) throw h.failure(page, `The admin page is titled "${(await h.headingOf(page)).text}", not "${title}".`, { hint: "The heading is the page's first one, above what it lists." });
});

/**
 * Assert the count the heading of the admin page shows ("Subscribers (2)"): how many it holds, over all its pages.
 *
 * Example #1: Then the admin page should count 2 items
 * Example #2: Then the admin page should count 1 item
 * Example #3: And the admin page should count 4 items
 * Example #4: Then the admin page should count 0 items
 * Example #5: And the admin page should count 3 items
 *
 * Fails with: The admin page counts 2 items, not 5.
 * Hint: The count is in brackets after the heading; a search narrows it.
 */
Then(/^the admin page should count (\d+) items?$/, async function (n) {
  const page = this.page;
  const got = await h.until(async () => { const t = await h.headingOf(page); return Number(t.count) === Number(n) ? t : null; }, h.wait(this));
  if (!got) {
    const t = await h.headingOf(page);
    throw h.failure(page, t.count === undefined ? `The heading "${t.text}" carries no count.` : `The admin page counts ${t.count} items, not ${n}.`, { hint: 'The count is in brackets after the heading; a search narrows it.' });
  }
});

/**
 * Assert the green message that answers a save at the top of the page (the words of the site, such as
 * "\"Weekly news\" created", "Test message sent" or "Settings saved").
 *
 * Example #1: Then the admin should confirm "\"Webship test News\" created"
 * Example #2: Then the admin should confirm "Test message sent"
 * Example #3: And the admin should confirm "deleted"
 * Example #4: Then the admin should confirm "Settings saved"
 * Example #5: And the admin should confirm "3 subscriber(s) deleted"
 *
 * Fails with: The admin did not confirm "created".
 * Hint: The action may have been refused (a red message), or the server may not have answered.
 */
Then(/^the admin should confirm "((?:[^"\\]|\\.)*)"$/, async function (text) {
  await h.expectToast(this.page, 'success', text.replace(/\\"/g, '"'), h.wait(this, 'request'));
});

/**
 * Assert the red message that answers a refused action at the top of the page, with the site's words.
 *
 * Example #1: Then the admin should refuse with "E-mail already exists."
 * Example #2: Then the admin should refuse with "No known subscribers to test."
 * Example #3: And the admin should refuse with "should appear exactly once"
 * Example #4: Then the admin should refuse with "permission denied"
 * Example #5: But the admin should refuse with "Invalid"
 *
 * Fails with: The admin did not refuse with "E-mail already exists.".
 * Hint: The action may have been accepted, or refused with other words: the message is the red one at the top of the page.
 */
Then(/^the admin should refuse with "((?:[^"\\]|\\.)*)"$/, async function (text) {
  await h.expectToast(this.page, 'danger', text.replace(/\\"/g, '"'), h.wait(this, 'request'));
});

/**
 * Open a tab of the settings (General, SMTP, Privacy, …) on the Settings page.
 *
 * Example #1: When I open the "SMTP" tab of the settings
 * Example #2: When I open the "General" tab of the settings
 * Example #3: And we open the "Privacy" tab of the settings
 * Example #4: When I open the "Performance" tab of the settings
 * Example #5: And I open the "Security" tab of the settings
 *
 * Fails with: The settings have no tab "Mail".
 * Hint: The tabs are named as the page shows them, such as "General" and "SMTP".
 */
When(/^(?:I|we) open the "([^"]*)" tab of the settings$/, async function (name) {
  const page = this.page;
  if (!/\/admin\/settings\/?$/.test(new URL(page.url() || 'about:blank', h.base(this)).pathname)) await h.go(this, '/admin/settings');
  const tab = page.getByRole('tab', { name: h.exactly(name) });
  if (!(await h.until(() => tab.isVisible(), h.wait(this)))) {
    throw h.failure(page, `The settings have no tab "${name}".`, { found: h.quoted(await page.getByRole('tab').allInnerTexts()), hint: 'The tabs are named as the page shows them, such as "General" and "SMTP".' });
  }
  await h.click(tab, this);
  await h.until(async () => (await tab.getAttribute('aria-selected')) === 'true', h.wait(this));
});

/** The panel of the settings tab that is open. */
function openPanel(page) {
  return page.locator('[role=tabpanel]:visible').first();
}

/**
 * Assert the value of a setting on the open tab of the settings, found by its label ("Root URL", "Site name"). A
 * switch reads "on" or "off".
 *
 * Example #1: Then the settings field "Site name" should hold "Mailing list"
 * Example #2: Then the settings field "Root URL" should hold "https://letters.example.com"
 * Example #3: And the settings field "Default `from` email" should hold "Webship test <noreply@example.com>"
 * Example #4: Then the settings field "Enable public subscription page" should hold "on"
 * Example #5: And the settings field "Send opt-in confirmation" should hold "on"
 *
 * Fails with: The setting "Site name" is "Mailing list", not "Newsletters".
 * Hint: Open the tab that holds it first: When I open the "General" tab of the settings
 */
Then(/^the settings field "([^"]*)" should hold "([^"]*)"$/, async function (label, value) {
  const page = this.page;
  const control = h.field(openPanel(page), label);
  if (!(await h.until(async () => (await control.count()) > 0, h.wait(this)))) {
    throw h.failure(page, `The open tab of the settings has no setting "${label}".`, { hint: 'Open the tab that holds it first: When I open the "General" tab of the settings' });
  }
  const read = async () => control.evaluate((e) => (e.type === 'checkbox' ? (e.checked ? 'on' : 'off') : e.value));
  const got = await h.until(async () => (h.same(await read(), value) ? 'yes' : ''), h.wait(this));
  if (!got) throw h.failure(page, `The setting "${label}" is "${await read()}", not "${value}".`, { hint: 'Open the tab that holds it first: When I open the "General" tab of the settings' });
});

/**
 * Change a setting on the open tab of the settings, found by its label; a switch takes "on" or "off". Nothing is kept
 * until the settings are saved.
 *
 * Example #1: When I set the settings field "Site name" to "Webship test newsletters"
 * Example #2: When I set the settings field "Enable public subscription page" to "off"
 * Example #3: And we set the settings field "Site name" to "Mailing list"
 * Example #4: When I set the settings field "Language" to "English"
 * Example #5: And I set the settings field "Root URL" to "https://letters.example.com"
 */
When(/^(?:I|we) set the settings field "([^"]*)" to "([^"]*)"$/, async function (label, value) {
  await h.setField(this.page, openPanel(this.page), label, value, this);
});

/**
 * Save the settings and wait while the server reloads with them (its notice "Reloading app …", then the page again).
 *
 * Example #1: When I save the settings and wait for the reload
 * Example #2: When we save the settings and wait for the reload
 * Example #3: And I save the settings and wait for the reload
 * Example #4: Then I save the settings and wait for the reload
 * Example #5: When save the settings and wait for the reload
 *
 * Fails with: The settings were not saved.
 * Hint: A field may be refused (a red message names it).
 */
When(/^(?:I |we )*save the settings and wait for the reload$/, async function () {
  const page = this.page;
  const answer = page.waitForResponse((r) => /\/api\/settings$/.test(r.url()) && r.request().method() === 'PUT', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(page.getByRole('button', { name: /^[^A-Za-z]*Save\s*$/ }).first(), this);
  const res = await answer;
  if (!res || !res.ok()) throw h.failure(page, 'The settings were not saved.', { found: res ? `HTTP ${res.status()}` : 'no answer', hint: 'A field may be refused (a red message names it).' });
  // The server restarts with the new settings; the page waits for it behind a full-page overlay.
  await h.ifShown(page.locator('.loading-overlay.is-full-page.is-active'), this);
  await h.adminReady(page, h.wait(this, 'page'));
});

/** The block of a mail server on the SMTP tab, by its place (1 is the first). */
async function mailServer(world, n) {
  const page = world.page;
  const panel = page.getByRole('tabpanel', { name: /SMTP/ });
  if (!(await panel.isVisible().catch(() => false))) {
    throw h.failure(page, 'The SMTP tab of the settings is not open.', { hint: 'Open it first: When I open the "SMTP" tab of the settings' });
  }
  const blocks = panel.locator('.block.box');
  const count = await blocks.count();
  if (Number(n) < 1 || Number(n) > count) throw h.failure(page, `There is no mail server ${n}: the settings list ${count}.`, { hint: 'Mail servers are counted from 1, in the order of the SMTP tab.' });
  return blocks.nth(Number(n) - 1);
}

/**
 * Assert whether a mail server of the SMTP tab is on, by its place (1 is the first).
 *
 * Example #1: Then the mail server 1 should be enabled
 * Example #2: Then the mail server 2 should not be enabled
 * Example #3: And the mail server 1 should be enabled
 * Example #4: But the mail server 2 should not be enabled
 * Example #5: Then the mail server 3 should not be enabled
 *
 * Fails with: The mail server 2 is enabled.
 * Hint: Its "Enabled" switch is at the top of its block on the SMTP tab.
 */
Then(/^the mail server (\d+) should( not)? be enabled$/, async function (n, not) {
  const block = await mailServer(this, n);
  const on = await block.locator('input[name=enabled]').first().isChecked();
  if (Boolean(not) === on) throw h.failure(this.page, `The mail server ${n} is ${on ? '' : 'not '}enabled.`, { hint: 'Its "Enabled" switch is at the top of its block on the SMTP tab.' });
});

/**
 * Assert the host and the port a mail server of the SMTP tab sends through.
 *
 * Example #1: Then the mail server 1 should send through "127.0.0.1" on the port "1025"
 * Example #2: Then the mail server 1 should send through "localhost" on the port "1025"
 * Example #3: And the mail server 2 should send through "smtp.example.com" on the port "587"
 * Example #4: Then the mail server 1 should send through "mail" on the port "1025"
 * Example #5: And the mail server 1 should send through "127.0.0.1" on the port "51025"
 *
 * Fails with: The mail server 1 sends through "smtp.yoursite.com" on the port "25".
 * Hint: The build points the first mail server at the mail catcher of the project.
 */
Then(/^the mail server (\d+) should send through "([^"]*)" on the port "(\d+)"$/, async function (n, host, port) {
  const block = await mailServer(this, n);
  const got = { host: await block.locator('input[name=host]').inputValue(), port: await block.locator('input[name=port]').first().inputValue() };
  if (got.host !== host || String(got.port) !== String(port)) {
    throw h.failure(this.page, `The mail server ${n} sends through "${got.host}" on the port "${got.port}".`, { hint: 'The build points the first mail server at the mail catcher of the project.' });
  }
});

/**
 * Test a mail server of the SMTP tab with its own "Test connection": a test mail sent to an address through the
 * server as the form shows it (saved or not). Wait for the answer ("Test message sent", or the server's error).
 *
 * Example #1: When I test the mail server 1 by sending to "webship-smtp@example.com"
 * Example #2: When we test the mail server 1 by sending to "editor@example.com"
 * Example #3: And I test the mail server 1 by sending to "webship-test@example.org"
 * Example #4: When I test the mail server 2 by sending to "webship-smtp@example.com"
 * Example #5: When I test the mail server 1 by sending to "administrator@example.com"
 */
When(/^(?:I|we) test the mail server (\d+) by sending to "([^"]*)"$/, async function (n, to) {
  const page = this.page;
  const block = await mailServer(this, n);
  const box = block.getByPlaceholder('email@site.com');
  if (!(await box.isVisible().catch(() => false))) await h.click(block.getByText('Test connection', { exact: true }), this);
  await h.until(() => box.isVisible(), h.wait(this));
  await box.fill(to);
  const answer = page.waitForResponse((r) => /\/api\/settings\/smtp\/test$/.test(r.url()), { timeout: h.wait(this, 'send') }).catch(() => null);
  await h.click(block.getByRole('button', { name: h.exactly('Send e-mail') }), this);
  await answer;
});

/**
 * Assert a row of the users page: an account by its username, with its user role.
 *
 * Example #1: Then the list of users should show "editor" with the role "Webship editor"
 * Example #2: Then the list of users should show "administrator" with the role "Super Admin"
 * Example #3: And the list of users should show "viewer" with the role "Webship viewer"
 * Example #4: Then the list of users should show "editor" with the role "Webship editor"
 * Example #5: And the list of users should show "administrator" with the role "Super Admin"
 *
 * Fails with: The account "editor" has the role "Super Admin", not "Webship viewer".
 * Hint: The role is the link in the Role column of its row.
 */
Then(/^the list of users should show "([^"]*)" with the role "([^"]*)"$/, async function (username, role) {
  const page = this.page;
  if (!/\/admin\/users\/?$/.test(new URL(page.url()).pathname)) await h.go(this, '/admin/users');
  const row = await h.rowNamed(page, 'Username', username, this);
  const got = h.fold(await row.locator('td[data-label=Role]').innerText()).replace(/^[^\w]+/, '').trim();
  if (!h.holds(got, role)) throw h.failure(page, `The account "${username}" has the role "${got}", not "${role}".`, { hint: 'The role is the link in the Role column of its row.' });
});

/**
 * Make a user role with a name and the permissions it allows (their names as the form lists them, such as
 * "campaigns:get"); every other permission is left off.
 *
 * Example #1: When I create the user role "Webship test Reader" allowing "lists:get_all, subscribers:get, campaigns:get"
 * Example #2: When I create the user role "Webship test Sender" allowing "campaigns:get, campaigns:send"
 * Example #3: And we create the user role "Webship test Importer" allowing "subscribers:import"
 * Example #4: When I create the user role "Webship test Lists" allowing "lists:get_all and lists:manage_all"
 * Example #5: When I create the user role "Webship test Templates" allowing "templates:get"
 *
 * Fails with: The role form has no permission "campaigns:fly".
 * Hint: The permissions are named as the form lists them, group by group, such as "subscribers:get".
 */
When(/^(?:I|we) create the user role "([^"]*)" allowing "([^"]*)"$/, async function (name, allowing) {
  const page = this.page;
  await h.go(this, '/admin/users/roles/users');
  await h.click(page.locator('[data-cy=btn-new]').first(), this);
  const m = await h.openModal(page, 'New user role', this);
  await m.locator('input[name=name]').fill(name);
  const wanted = h.items(allowing);
  const all = await m.locator('input[type=checkbox]').evaluateAll((a) => a.map((x) => x.value));
  const unknown = wanted.filter((w) => !all.includes(w));
  if (unknown.length) throw h.failure(page, `The role form has no permission ${h.quoted(unknown)}.`, { found: h.quoted(all), hint: 'The permissions are named as the form lists them, group by group, such as "subscribers:get".' });
  for (const value of all) {
    const box = m.locator(`input[type=checkbox][value="${value}"]`);
    if ((await box.isChecked()) !== wanted.includes(value)) await h.click(box.locator('xpath=..').locator('.check'), this);
  }
  const answer = page.waitForResponse((r) => /\/api\/roles\/users$/.test(r.url()) && r.request().method() === 'POST', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.click(m.getByRole('button', { name: h.exactly('Save') }), this);
  await answer;
});

/**
 * Assert whether a user role allows a permission (read in its form, which is closed again).
 *
 * Example #1: Then the user role "Webship test Reader" should allow "campaigns:get"
 * Example #2: Then the user role "Webship test Reader" should not allow "campaigns:send"
 * Example #3: And the user role "Webship editor" should allow "subscribers:import"
 * Example #4: But the user role "Webship viewer" should not allow "settings:manage"
 * Example #5: And the user role "Webship viewer" should allow "lists:get_all"
 *
 * Fails with: The user role "Webship viewer" does not allow "settings:manage".
 * Hint: A role allows the permissions ticked in its form.
 */
Then(/^the user role "([^"]*)" should( not)? allow "([^"]*)"$/, async function (name, not, permission) {
  const page = this.page;
  if (!/\/admin\/users\/roles\/users\/?$/.test(new URL(page.url()).pathname)) await h.go(this, '/admin/users/roles/users');
  const row = await h.rowNamed(page, 'Role', name, this);
  const edit = row.locator('[data-cy=btn-edit]');
  if (await edit.count()) await h.click(edit, this); else await h.click(row.locator('td[data-label=Role] a').first(), this);
  const m = await h.openModal(page, name, this);
  const box = m.locator(`input[type=checkbox][value="${permission}"]`);
  if (!(await box.count())) throw h.failure(page, `The role form has no permission "${permission}".`, { hint: 'The permissions are named as the form lists them, such as "subscribers:get".' });
  const on = await box.isChecked();
  await h.click(m.getByRole('button', { name: h.exactly('Close') }), this);
  if (Boolean(not) === on) throw h.failure(page, `The user role "${name}" ${on ? 'allows' : 'does not allow'} "${permission}".`, { hint: 'A role allows the permissions ticked in its form.' });
});

/**
 * Assert whether the user roles page shows a role.
 *
 * Example #1: Then the list of user roles should show "Webship test Reader"
 * Example #2: Then the list of user roles should not show "Webship test Reader"
 * Example #3: And the list of user roles should show "Super Admin"
 * Example #4: And the list of user roles should show "Webship editor"
 * Example #5: But the list of user roles should not show "Webship test Sender"
 */
Then(/^the list of user roles should( not)? show "([^"]*)"$/, async function (not, name) {
  if (!/\/admin\/users\/roles\/users\/?$/.test(new URL(this.page.url()).pathname)) await h.go(this, '/admin/users/roles/users');
  await h.expectRow(this.page, 'Role', name, Boolean(not), this);
});

/**
 * Delete a user role through its row's "Delete", answering "Ok"; wait for the site's answer.
 *
 * Example #1: When I delete the user role "Webship test Reader"
 * Example #2: When we delete the user role "Webship test Sender"
 * Example #3: And I delete the user role "Webship test Importer"
 * Example #4: Then I delete the user role "Webship test Lists"
 * Example #5: When I delete the user role "Webship test Templates"
 */
When(/^(?:I|we) delete the user role "([^"]*)"$/, async function (name) {
  const page = this.page;
  if (!/\/admin\/users\/roles\/users\/?$/.test(new URL(page.url()).pathname)) await h.go(this, '/admin/users/roles/users');
  const row = await h.rowNamed(page, 'Role', name, this);
  await h.click(row.locator('[data-cy=btn-delete]'), this);
  const answer = page.waitForResponse((r) => /\/api\/roles\/\d+$/.test(r.url()) && r.request().method() === 'DELETE', { timeout: h.wait(this, 'request') }).catch(() => null);
  await h.confirmDialog(page, this);
  await answer;
});
