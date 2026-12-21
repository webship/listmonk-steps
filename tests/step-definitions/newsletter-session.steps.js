'use strict';

// Session step definitions: logging in with the users registry, the login form and its refusal, logging out, who the
// session is, the first-run form of a fresh install (its first administrator), and what the admin lets an account see.
//
// The other step files: newsletter-admin (pages, messages, settings, users and roles), newsletter-lists,
// newsletter-subscribers, newsletter-campaigns (campaigns and templates) and newsletter-public (the public pages).

const { Given, When, Then } = require('@cucumber/cucumber');
const h = require('./newsletter-helpers');

/**
 * Log in with an account of the users registry in cucumber.js (`worldParameters.users`), by its handle, and make sure
 * the session is that account's. The first time in a run the account goes through the login form; after that its
 * session is put back.
 *
 * Example #1: Given I am a logged in user with the "administrator" user
 * Example #2: Given I am a logged in user with the "editor" user
 * Example #3: Given we are a logged in user with the "viewer" user
 * Example #4: And I am a logged in user with the "editor" user
 * Example #5: When I am a logged in user with the "administrator" user
 *
 * Fails with: The "editor" user could not log in: Invalid login or password
 * Hint: Check its username and password in worldParameters.users; the build of the site makes the account "editor".
 */
Given(/^(I am|we are) a logged in user with the "([^"]*)" user$/, async function (pronounCase, handle) {
  await h.signInAs(this, handle);
});

/**
 * Log in through the login form with the username and the password of an account of the users registry, and assert
 * nothing: the step to use when the scenario is about the login itself.
 *
 * Example #1: When I log in with the "editor" user
 * Example #2: When I log in with the "administrator" user
 * Example #3: When we log in with the "viewer" user
 * Example #4: And I log in with the "editor" user
 * Example #5: When log in with the "administrator" user
 */
When(/^(I |we )*log in with the "([^"]*)" user$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  await h.dropSession(this);
  await h.submitLogin(this, user.username, user.password);
});

/**
 * Fill in the login form with a username and a password as typed in the step, and send it. It asserts nothing.
 *
 * Example #1: When I log in as "editor" with the password "not-the-right-one"
 * Example #2: When I log in as "nobody" with the password "whatever123"
 * Example #3: When we log in as "viewer" with the password "wrong-password"
 * Example #4: And I log in as "administrator" with the password "12345678"
 * Example #5: When log in as "someone" with the password "nope12345"
 */
When(/^(I |we )*log in as "([^"]*)" with the password "([^"]*)"$/, async function (pronounCase, username, password) {
  await h.dropSession(this);
  await h.submitLogin(this, username, password);
});

/**
 * Forget the browser's session: the next page is a visitor's.
 *
 * Example #1: Given I am not logged in
 * Example #2: Given we are not logged in
 * Example #3: And I am not logged in
 * Example #4: When I am not logged in
 * Example #5: Then I am not logged in
 */
Given(/^(I am|we are) not logged in$/, async function (pronounCase) {
  await h.dropSession(this);
});

/**
 * Assert that the login form refused, with its own words.
 *
 * Example #1: Then the login should be refused with "Invalid login or password"
 * Example #2: Then the login should be refused with "Invalid login"
 * Example #3: And the login should be refused with "Invalid login or password"
 * Example #4: Then the login should be refused with "password"
 * Example #5: But the login should be refused with "Invalid login or password"
 *
 * Fails with: The login was not refused with "Invalid login or password".
 * Hint: The account may have logged in; the refusal is the red line above the button of the form.
 */
Then(/^the login should be refused with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const said = await h.until(() => h.loginRefusal(page), h.wait(this));
  if (!said || !h.holds(said, expected)) {
    throw h.failure(page, `The login was not refused with "${expected}".`, { found: said ? `"${said}"` : 'no refusal', hint: 'The account may have logged in; the refusal is the red line above the button of the form.' });
  }
});

/**
 * Assert who the browser's session is: an account of the users registry, by its handle (the site's own profile
 * answer, not the page's text).
 *
 * Example #1: Then I should be logged in as "editor"
 * Example #2: Then I should be logged in as "administrator"
 * Example #3: And we should be logged in as "viewer"
 * Example #4: Then I should be logged in as "viewer"
 * Example #5: And I should be logged in as "editor"
 *
 * Fails with: The session is not the "editor" user's.
 * Hint: The login may have been refused; Then the login should be refused with "…" says why.
 */
Then(/^(I |we )*should be logged in as "([^"]*)"$/, async function (pronounCase, handle) {
  const user = h.resolveUser(this, handle);
  const who = await h.until(async () => {
    const me = await h.currentUser(this);
    return h.same(me, user.username) ? me : '';
  }, h.wait(this));
  if (!who) {
    throw h.failure(this.page, `The session is not the "${handle}" user's.`, { found: (await h.currentUser(this)) || 'nobody is logged in', hint: 'The login may have been refused; Then the login should be refused with "…" says why.' });
  }
  this.amLoggedIn = handle;
});

/**
 * Assert that nobody is logged in: the site does not know the browser's session.
 *
 * Example #1: Then I should not be logged in
 * Example #2: And I should not be logged in
 * Example #3: Then we should not be logged in
 * Example #4: But I should not be logged in
 * Example #5: Then should not be logged in
 *
 * Fails with: The browser is still logged in as "administrator".
 * Hint: Log out with: When I log out through the account menu
 */
Then(/^(I |we )*should not be logged in$/, async function (pronounCase) {
  const who = await h.until(async () => ((await h.currentUser(this)) ? '' : 'nobody'), h.wait(this));
  if (!who) throw h.failure(this.page, `The browser is still logged in as "${await h.currentUser(this)}".`, { hint: 'Log out with: When I log out through the account menu' });
});

/**
 * Log out through the account menu at the top right of the admin (its avatar), as a person does.
 *
 * Example #1: When I log out through the account menu
 * Example #2: When we log out through the account menu
 * Example #3: And I log out through the account menu
 * Example #4: Then I log out through the account menu
 * Example #5: When log out through the account menu
 *
 * Fails with: The account menu has no "Logout".
 * Hint: Open a page of the admin first: the account menu is in its top bar.
 */
When(/^(I |we )*log out through the account menu$/, async function (pronounCase) {
  const page = this.page;
  if (!/\/admin(\/|$)/.test(new URL(page.url() || 'about:blank', h.base(this)).pathname) || /\/admin\/login/.test(page.url())) await h.go(this, '/admin/');
  await h.adminReady(page);
  const menu = page.locator('.navbar-item.has-dropdown.user');
  await h.click(menu.locator('.navbar-link'), this);
  const logout = menu.locator('.navbar-dropdown a').filter({ hasText: h.exactly('Logout') }).last();
  if (!(await h.until(() => logout.isVisible(), h.wait(this)))) throw h.failure(page, 'The account menu has no "Logout".', { hint: 'Open a page of the admin first: the account menu is in its top bar.' });
  await h.click(logout, this);
  const out = await h.until(async () => !/\/admin(\/|$)/.test(new URL(page.url()).pathname), h.wait(this, 'page'));
  if (!out) throw h.failure(page, 'The site did not leave the admin after "Logout".', { hint: 'The account menu\'s "Logout" ends the session and opens the login page.' });
  this.amLoggedIn = '';
});

/**
 * Assert that the site shows its first-run form: a fresh install with no account yet, which asks for the first
 * administrator (the Super Admin).
 *
 * Example #1: Then I should see the first-run form
 * Example #2: Then we should see the first-run form
 * Example #3: And I should see the first-run form
 * Example #4: Then I should not see the first-run form
 * Example #5: But I should not see the first-run form
 *
 * Fails with: The site does not show its first-run form.
 * Hint: The site has an account already: the form shows only on a fresh install (the build with FIRST_RUN=1).
 */
Then(/^(I |we )*should( not)? see the first-run form$/, async function (pronounCase, not) {
  const page = this.page;
  if (!/\/admin\/login/.test(page.url())) await h.gotoUrl(page, h.url(this, '/admin/login'));
  const repeat = page.getByLabel('Repeat password');
  const shown = await h.until(async () => ((await repeat.isVisible().catch(() => false)) ? 'yes' : (not ? 'no' : '')), not ? 2000 : h.wait(this, 'page'));
  if (!not && shown !== 'yes') throw h.failure(page, 'The site does not show its first-run form.', { hint: 'The site has an account already: the form shows only on a fresh install (the build with FIRST_RUN=1).' });
  if (not && shown === 'yes') throw h.failure(page, 'The site shows its first-run form: it has no account yet.', { hint: 'Make the first administrator: When I make the first administrator "administrator" with the email "administrator@example.com" and the password "…"' });
});

/**
 * Fill in the first-run form of a fresh install and send it: the first administrator's username, email address and
 * password, the password typed twice (or, with "repeated as", a second password, for the refusal). It asserts
 * nothing; after a good answer the site logs the new administrator in.
 *
 * Example #1: When I make the first administrator "administrator" with the email "administrator@example.com" and the password "dD.123123ddd"
 * Example #2: When I make the first administrator "administrator" with the email "administrator@example.com" and the password "dD.123123ddd" repeated as "dD.123123ddx"
 * Example #3: When we make the first administrator "chief" with the email "chief@example.com" and the password "a-long-password"
 * Example #4: And I make the first administrator "administrator" with the email "administrator@example.com" and the password "short" repeated as "short"
 * Example #5: When I make the first administrator "admin" with the email "admin@example.org" and the password "12345678"
 */
When(/^(I |we )*make the first administrator "([^"]*)" with the email "([^"]*)" and the password "([^"]*)"(?: repeated as "([^"]*)")?$/, async function (pronounCase, username, email, password, repeated) {
  const page = this.page;
  if (!/\/admin\/login/.test(page.url())) await h.gotoUrl(page, h.url(this, '/admin/login'));
  const repeat = page.getByLabel('Repeat password');
  if (!(await h.until(() => repeat.isVisible(), h.wait(this, 'page')))) throw h.failure(page, 'The site does not show its first-run form.', { hint: 'The site has an account already: the form shows only on a fresh install.' });
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await repeat.fill(repeated === undefined || repeated === null ? password : repeated);
  await Promise.all([page.waitForLoadState('domcontentloaded'), h.click(page.getByRole('button', { name: h.exactly('Continue') }), this)]);
  await h.until(async () => /\/admin\/?$/.test(new URL(page.url()).pathname) || (await page.locator('.error').count()) > 0, h.wait(this, 'page'));
});

/**
 * Assert that the first-run form refused, with its own words.
 *
 * Example #1: Then the first-run form should refuse with "Passwords don't match"
 * Example #2: Then the first-run form should refuse with "match"
 * Example #3: And the first-run form should refuse with "Passwords don't match"
 * Example #4: But the first-run form should refuse with "Passwords don't match"
 * Example #5: Then the first-run form should refuse with "Passwords"
 *
 * Fails with: The first-run form did not refuse with "Passwords don't match".
 * Hint: The form may have been accepted (the site then shows its dashboard).
 */
Then(/^the first-run form should refuse with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const said = await h.until(() => h.loginRefusal(page), h.wait(this));
  if (!said || !h.holds(said, expected)) throw h.failure(page, `The first-run form did not refuse with "${expected}".`, { found: said ? `"${said}"` : 'no refusal', hint: 'The form may have been accepted (the site then shows its dashboard).' });
});

/**
 * Assert that the admin's side menu offers a page to this account, or does not: the menu shows only what the
 * account's role allows.
 *
 * Example #1: Then the admin menu should offer "Settings"
 * Example #2: Then the admin menu should not offer "Settings"
 * Example #3: And the admin menu should not offer "User roles"
 * Example #4: And the admin menu should offer "All campaigns"
 * Example #5: But the admin menu should not offer "Import"
 *
 * Fails with: The admin menu does not offer "Settings".
 * Hint: The account's role may not allow it: a user role lists what its accounts may see.
 */
Then(/^the admin menu should( not)? offer "([^"]*)"$/, async function (not, name) {
  const page = this.page;
  if (!/\/admin(\/|$)/.test(new URL(page.url() || 'about:blank', h.base(this)).pathname)) await h.go(this, '/admin/');
  await h.adminReady(page);
  const names = await h.menuNames(page);
  const has = names.some((n) => h.same(n, name));
  if (!not && !has) throw h.failure(page, `The admin menu does not offer "${name}".`, { found: h.quoted(names), hint: "The account's role may not allow it: a user role lists what its accounts may see." });
  if (not && has) throw h.failure(page, `The admin menu offers "${name}".`, { found: h.quoted(names), hint: "The account's role allows it: a user role lists what its accounts may see." });
});

/**
 * Assert that the admin refused to show a page to this account, with its words ("permission denied: …").
 *
 * Example #1: Then the admin should deny access with "permission denied: settings:get"
 * Example #2: Then the admin should deny access with "permission denied"
 * Example #3: And the admin should deny access with "permission denied: users:get"
 * Example #4: Then the admin should deny access with "settings:get"
 * Example #5: But the admin should deny access with "permission denied: roles:get"
 *
 * Fails with: The admin did not deny access with "permission denied: settings:get".
 * Hint: The account's role may allow the page; a refusal shows as a red notice in the page and at its top.
 */
Then(/^the admin should deny access with "([^"]*)"$/, async function (expected) {
  const page = this.page;
  const seen = new Set();
  const found = await h.until(async () => {
    const alerts = await page.locator('[role=alert], .notification.is-danger').allInnerTexts().catch(() => []);
    alerts.forEach((a) => seen.add(h.fold(a)));
    (await h.toasts(page)).filter((t) => t.kind === 'danger').forEach((t) => seen.add(t.text));
    return [...seen].find((t) => h.holds(t, expected));
  }, h.wait(this));
  if (!found) throw h.failure(page, `The admin did not deny access with "${expected}".`, { found: seen.size ? h.quoted([...seen]) : 'no refusal', hint: "The account's role may allow the page; a refusal shows as a red notice in the page and at its top." });
});
