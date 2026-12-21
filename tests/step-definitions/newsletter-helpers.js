'use strict';

// Shared helpers for the step files of this pack.
//
// Not a step file: it registers no step definitions. It holds what the steps share, and what a project can require
// for steps of its own: the site's address (worldParameters.launchUrl), the accounts (worldParameters.users), the waits
// on the admin's own signals, and the parts of a page the steps read (the fields of a form by their labels, the rows
// of a table by the label of their cells, the dialogs and the messages).
//
// The admin is a single-page application under /admin. Each page sets the document title "<Page> / <site>" and a
// heading with the count of what it lists ("Lists (2)"); while it fetches, it draws a loading overlay
// (`.loading-overlay.is-active`), and every save answers with a short message at the top of the page (a toast: green
// for done, red for refused). The steps wait for those, never on the clock. A form opens in a modal; a question
// ("Are you sure?") opens in a dialog with "Cancel" and "Ok". Table cells carry the label of their column
// (data-label), so a row is found by its name the way a person reads it.
//
// The public pages (the subscription form, the opt-in and the preferences pages, the login and first-run forms) are
// pages of the server, not of the application: each answer is a new page.

const webship = require('webship-js/tests/step-definitions/webship');

const { ifShown } = webship;

// The budgets of the waits: each is a ceiling, not a pause, and each comes from the configuration, never from a
// time written here. `element` (what a step waits to see after an action), `request` and `page` (an answer of the
// server, a page) are webship-js's waitBudget: WEBSHIP_WAIT_STEP / _PAGE, then worldParameters.timeouts.step / .page,
// then 10 s / 30 s, kept below the step timeout (45 s). `send` (a mail sent, a campaign that runs) is
// WEBSHIP_NEWSLETTER_SEND_WAIT, then worldParameters.newsletter.sendWait (seconds), then the page length. `refresh` (how
// often a step that follows a running campaign opens its page again) is WEBSHIP_NEWSLETTER_REFRESH, then
// worldParameters.newsletter.refresh (seconds), then webship-js's lookup length.
const WAIT_KINDS = { element: 'step', request: 'page', page: 'page' };

/** The pack's own setting (seconds) as ms, from its env var or worldParameters.newsletter; 0 when not set. */
function setting(world, env, key) {
  const settings = (world && world.parameters && world.parameters.newsletter) || {};
  const seconds = Number(process.env[env]) || Number(settings[key]);
  return seconds > 0 ? seconds * 1000 : 0;
}

/** The configured length (ms) of a wait of a kind ("element", "request", "page", "send", "refresh"). */
function wait(world, kind = 'element') {
  if (kind === 'send') return setting(world, 'WEBSHIP_NEWSLETTER_SEND_WAIT', 'sendWait') || webship.waitBudget(world, 'page');
  if (kind === 'refresh') return setting(world, 'WEBSHIP_NEWSLETTER_REFRESH', 'refresh') || webship.waitBudget(world, 'lookup');
  return webship.waitBudget(world, WAIT_KINDS[kind] || kind);
}

/**
 * Deprecated: use wait(world, kind), which reads worldParameters too. Kept for 2.0.x: the lengths from the env vars
 * and webship-js's defaults.
 */
const WAIT = {
  get element() { return wait(undefined, 'element'); },
  get request() { return wait(undefined, 'request'); },
  get page() { return wait(undefined, 'page'); },
  get send() { return wait(undefined, 'send'); },
};

// The pages of the admin, by the names its side menu gives them.
const ADMIN_PAGES = {
  dashboard: '/admin/',
  'all lists': '/admin/lists',
  lists: '/admin/lists',
  forms: '/admin/lists/forms',
  'all subscribers': '/admin/subscribers',
  subscribers: '/admin/subscribers',
  import: '/admin/subscribers/import',
  bounces: '/admin/subscribers/bounces',
  'all campaigns': '/admin/campaigns',
  campaigns: '/admin/campaigns',
  'create new': '/admin/campaigns/new',
  media: '/admin/campaigns/media',
  templates: '/admin/campaigns/templates',
  analytics: '/admin/campaigns/analytics',
  users: '/admin/users',
  'user roles': '/admin/users/roles/users',
  'list roles': '/admin/users/roles/lists',
  settings: '/admin/settings',
  maintenance: '/admin/settings/maintenance',
  logs: '/admin/settings/logs',
};

/** webship-js's failure: a message with what was expected, what was found, and a hint. */
function failure(page, message, options) {
  return webship.failure(page, message, options);
}

/** webship-js's friendly error (a mistake in the feature or the configuration). */
function friendly(options) {
  return webship.friendly(options);
}

/** The site's address, the launch URL of cucumber.js, without a trailing slash. */
function base(world) {
  const address = (world.parameters && world.parameters.launchUrl) || '';
  if (!address) throw friendly({ message: 'No launch URL is set, so the site has no address.', hint: 'Set worldParameters.launchUrl in cucumber.js, or LAUNCH_URL in the environment.' });
  return String(address).replace(/\/+$/, '');
}

/** An address of the site: a path (with a leading slash) on the launch URL. */
function url(world, path) {
  return `${base(world)}${path && path.startsWith('/') ? path : `/${path || ''}`}`;
}

/**
 * Wait until fn() gives a truthy value, within the budget (ms; give wait(world, kind)), with webship-js's
 * `eventually`. Returns that value, or undefined when it did not come in time: the step then fails with what it
 * read, in its own words. (eventually reads errors of fn() as "not yet", so what it throws is the wait running out.)
 */
async function until(fn, budget = WAIT.element) {
  try {
    return await webship.eventually(undefined, fn, (value) => Boolean(value), { timeout: budget });
  } catch (e) {
    return undefined;
  }
}

/**
 * Click a located element with webship-js's `clickLocator`: the one visible match, Playwright's actionability, and a
 * failure that says why the click could not happen (nothing matches, hidden, disabled, what is on top), with the page.
 * Waits the step length (wait(world)).
 */
async function click(locator, world) {
  await webship.clickLocator(locator.page(), locator, String(locator), { world, timeout: wait(world) });
}

/** Open an address with webship-js's gotoUrl (friendly errors for a refused connection or an unknown host). */
async function gotoUrl(page, address) {
  await webship.gotoUrl(page, address);
}

/** A text with its white space folded. */
function fold(s) {
  return String(s === undefined || s === null ? '' : s).replace(/\s+/g, ' ').trim();
}

/** Whether a text holds another, letter case and white space ignored. */
function holds(haystack, needle) {
  return fold(haystack).toLowerCase().includes(fold(needle).toLowerCase());
}

/** Whether two texts are the same, letter case and white space ignored. */
function same(a, b) {
  return fold(a).toLowerCase() === fold(b).toLowerCase();
}

/** A regular expression that matches a text exactly, white space folded (for Playwright's hasText and names). */
function exactly(text) {
  return new RegExp(`^\\s*${fold(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+')}\\s*$`, 'i');
}

/** A list of texts for a message: "a", "b" and "c" (or "none"). */
function quoted(list) {
  const items = [...new Set(list.map((s) => fold(s)).filter(Boolean))].map((s) => `"${s}"`);
  if (!items.length) return 'none';
  return items.length === 1 ? items[0] : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** A comma-separated list of a step ("a, b and c" or "a, b, c") as its items. */
function items(text) {
  return String(text || '').split(/\s*,\s*|\s+and\s+/).map((s) => s.trim()).filter(Boolean);
}

/**
 * An account of the users registry (worldParameters.users), by its handle: webship-js's `resolveUser` (the
 * WEBSHIP_USER_<HANDLE>_USERNAME / _PASSWORD env vars win; an unknown handle fails with the handles there are).
 */
function resolveUser(world, handle) {
  const user = webship.resolveUser(world, handle);
  return { username: user.username, password: user.password, email: user.email, name: user.name };
}

/** Wait until the admin has drawn a page: its navigation bar, and no loading overlay showing. */
async function adminReady(page, budget = WAIT.page) {
  const state = await until(async () => {
    if (/\/admin\/login/.test(page.url())) return 'login';
    const bar = await page.locator('nav.navbar').first().isVisible().catch(() => false);
    if (!bar) return '';
    const busy = await page.evaluate(() => [...document.querySelectorAll('.loading-overlay.is-active')]
      .some((o) => o.offsetParent !== null || getComputedStyle(o).position === 'fixed' && getComputedStyle(o).display !== 'none')).catch(() => true);
    // A page this account may not see keeps its overlay under the refusal it shows.
    if (busy && (await page.locator('[role=alert]').first().isVisible().catch(() => false))) return 'ready';
    return busy ? '' : 'ready';
  }, budget);
  if (state === 'login') throw failure(page, 'The site asks to log in instead of showing the admin.', { hint: 'Log in first: Given I am a logged in user with the "administrator" user' });
  if (state !== 'ready') throw failure(page, 'The admin did not finish drawing the page (its navigation bar, with no loading overlay).', { hint: 'Open the page in a browser: its scripts may have failed, or the server may be restarting.' });
}

/** Open an address of the site and wait for its page (the admin, or a page of the server). */
async function go(world, path) {
  const page = world.page;
  await webship.gotoUrl(page, url(world, path));
  if (path.startsWith('/admin') && !path.startsWith('/admin/login')) await adminReady(page, wait(world, 'page'));
}

/** The admin page a step names: its menu name ("All lists", "User roles"), lower case ignored. */
function adminPath(name) {
  const path = ADMIN_PAGES[fold(name).toLowerCase()];
  if (!path) throw friendly({ message: `The admin has no page "${name}" this pack knows.`, hint: `Use one of the names of its side menu: ${quoted(Object.keys(ADMIN_PAGES))}.` });
  return path;
}

/** The heading of the admin page, without its count: "Lists (2)" is "Lists". */
async function headingOf(page) {
  const text = fold((await page.locator('h1').allInnerTexts())[0]);
  return { text: text.replace(/\s*\(\d+\)\s*$/, ''), count: (text.match(/\((\d+)\)\s*$/) || [])[1] };
}

/** The messages shown at the top of the page now: [{ kind: 'success' | 'danger' | …, text }]. */
async function toasts(page) {
  return page.evaluate(() => [...document.querySelectorAll('.notices .toast, .toast')].map((t) => ({
    kind: ((t.className.match(/is-(success|danger|warning|info)/) || [])[1]) || 'success',
    text: (t.textContent || '').replace(/\s+/g, ' ').trim(),
  }))).catch(() => []);
}

/** Wait for a message of a kind ('success' or 'danger') that holds a text; fails with what was shown. */
async function expectToast(page, kind, text, budget = WAIT.request) {
  const seen = new Set();
  const found = await until(async () => {
    const all = await toasts(page);
    all.forEach((t) => seen.add(`${t.kind}: ${t.text}`));
    return all.find((t) => t.kind === kind && holds(t.text, text));
  }, budget);
  if (!found) {
    const what = kind === 'danger' ? 'refuse with' : 'confirm';
    throw failure(page, `The admin did not ${what} "${text}".`, {
      found: seen.size ? quoted([...seen]) : 'no message',
      hint: kind === 'danger' ? 'The action may have been accepted, or refused with other words: the message is the red one at the top of the page.' : 'The action may have been refused (a red message), or the server may not have answered.',
    });
  }
  return found;
}

/** The open modal (a form), the last one opened. */
function modal(page) {
  return page.locator('.modal.is-active:not(.dialog)').last();
}

/** Wait for a modal with a heading, and return it. */
async function openModal(page, heading, world) {
  const m = modal(page);
  const ok = await until(async () => (await m.isVisible()) && (!heading || holds((await m.locator('h4').allInnerTexts())[0], heading)), wait(world));
  if (!ok) throw failure(page, `No "${heading}" form opened.`, { hint: 'The button or link that opens it may be missing for this account (its role may not allow it).' });
  return m;
}

/** Answer the open question ("Are you sure?") with its "Ok" button; returns its text. */
async function confirmDialog(page, world) {
  const d = page.locator('.dialog.modal.is-active').last();
  if (!(await until(() => d.isVisible(), wait(world)))) throw failure(page, 'No question ("Are you sure?") opened to confirm.', { hint: 'The link that asks it may be missing for this account.' });
  const text = fold((await d.locator('.modal-card-body').allInnerTexts()).join(' '));
  await click(d.getByRole('button', { name: exactly('Ok') }), world);
  await until(async () => !(await d.isVisible().catch(() => false)), wait(world));
  return text;
}

/** The control of a form field found by its label (`.field > label`), inside a container. */
function field(container, label) {
  // A field's label sits right in it, in its .field-label (a horizontal field), or beside its switch.
  return container.locator('.field').filter({ has: container.page().locator(':scope > label.label, :scope > .field-label > label.label, :scope > label.switch > .control-label', { hasText: exactly(label) }) }).first()
    .locator('input:not([type=hidden]), select, textarea, .cm-content').first();
}

/** Fill a field of a form by its label (text, select, switch or code editor). */
async function setField(page, container, label, value, world) {
  const control = field(container, label);
  if (!(await control.count())) {
    throw failure(page, `The form has no field "${label}".`, { found: quoted(await container.locator('.field > label.label, .field > .field-label > label.label').allInnerTexts()), hint: 'A field is named by the label above it, as the form shows it.' });
  }
  const tag = await control.evaluate((e) => (e.classList.contains('cm-content') ? 'code' : `${e.tagName.toLowerCase()}:${e.type || ''}`));
  if (tag.startsWith('select')) {
    const options = await control.evaluate((s) => [...s.options].map((o) => ({ value: o.value, text: o.text.trim() })));
    const option = options.find((o) => same(o.text, value) || same(o.value, value));
    if (!option) throw failure(page, `The field "${label}" has no choice "${value}".`, { found: quoted(options.map((o) => o.text)) });
    await control.selectOption(option.value);
  } else if (tag === 'input:checkbox') {
    const on = /^(on|yes|true|checked|enabled)$/i.test(value);
    if ((await control.isChecked()) !== on) await click(control.locator('xpath=..').locator('.check'), world);
  } else if (tag === 'code') {
    await click(control, world);
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.press('Delete');
    await page.keyboard.insertText(value);
  } else {
    await control.fill(value);
  }
}

/** Choose an item in an autocomplete box (the lists of a subscriber, a campaign or an import). */
async function choose(page, input, item, world) {
  await click(input, world);
  await input.fill(fold(item));
  const option = page.locator('.autocomplete .dropdown-item').filter({ hasText: exactly(item) }).first();
  if (!(await until(() => option.isVisible(), wait(world)))) {
    const offered = await page.locator('.autocomplete .dropdown-item').allInnerTexts();
    throw failure(page, `"${item}" is not offered in the box.`, { found: quoted(offered), hint: 'The box offers the existing names that start like the text typed.' });
  }
  await click(option, world);
}

/** The rows of the table whose cell of a column (its data-label) holds a name exactly, or as its link's text. */
function rowsNamed(page, column, name) {
  return page.locator('tbody tr').filter({
    has: page.locator(`td[data-label="${column}"]`).filter({ has: page.locator('a', { hasText: exactly(name) }) }),
  });
}

/** The texts of a column's cells (their first link, else the cell), to say what a table shows. */
async function columnTexts(page, column) {
  return page.locator(`tbody td[data-label="${column}"]`).evaluateAll((cells) => cells.map((c) => {
    const a = c.querySelector('a');
    return (a ? a.textContent : c.textContent).replace(/\s+/g, ' ').trim();
  })).catch(() => []);
}

/** Wait until the table shows a row with a name in a column (or shows none, with `absent`). */
async function expectRow(page, column, name, absent, world) {
  const ok = await until(async () => {
    const n = await rowsNamed(page, column, name).count();
    return absent ? n === 0 : n > 0;
  }, wait(world));
  if (!ok) {
    throw failure(page, absent ? `The table still shows "${name}".` : `The table shows no "${name}".`, {
      found: quoted(await columnTexts(page, column)),
      hint: absent ? 'It may not have been deleted, or the page may not have been fetched again.' : 'Search for it, or check the page of the table: only its first page is read.',
    });
  }
}

/** A row found by its name, or a failure that lists the names. */
async function rowNamed(page, column, name, world) {
  await expectRow(page, column, name, false, world);
  return rowsNamed(page, column, name).first();
}

/** A request of the site's API with the browser's session (the account logged in). */
async function apiGet(world, path) {
  const res = await world.page.request.get(url(world, path));
  if (!res.ok()) throw failure(world.page, `The site's API answered ${res.status()} for ${path}.`, { hint: 'The account logged in may not be allowed to read it.' });
  return (await res.json()).data;
}

// The sessions of the accounts, by handle, for the run: an account goes through the login form once; after that its
// session cookie is put back.
const sessions = new Map();

/** Who the browser's session is (its username), or '' when nobody is logged in. */
async function currentUser(world) {
  const res = await world.page.request.get(url(world, '/api/profile')).catch(() => null);
  if (!res || !res.ok()) return '';
  const body = await res.json().catch(() => ({}));
  return (body.data && body.data.username) || '';
}

/** Forget the session of the browser (its cookies of the site). */
async function dropSession(world) {
  const host = new URL(base(world)).hostname;
  const keep = (await world.context.cookies()).filter((c) => !host.endsWith(c.domain.replace(/^\./, '')));
  await world.context.clearCookies();
  if (keep.length) await world.context.addCookies(keep);
  world.amLoggedIn = '';
}

/** Fill in the login form with a username and a password and send it; asserts nothing. */
async function submitLogin(world, username, password) {
  const page = world.page;
  await webship.gotoUrl(page, url(world, '/admin/login'));
  const form = page.locator('form[action="/admin/login"]');
  if (!(await until(() => form.isVisible(), wait(world, 'page')))) {
    throw failure(page, 'The site shows no login form.', { hint: 'A fresh install asks for its first administrator first; or the site is not running at the launch URL.' });
  }
  await form.getByLabel('Username').fill(username);
  await form.getByLabel('Password').fill(password);
  await Promise.all([page.waitForLoadState('domcontentloaded'), click(form.getByRole('button', { name: exactly('Login') }), world)]);
  await until(async () => !/\/admin\/login/.test(page.url()) || (await page.locator('.error').count()) > 0, wait(world, 'page'));
}

/** The refusal the login (or the first-run) form shows now, or '' (one read, no wait: a step polls it). */
async function loginRefusal(page) {
  return fold((await page.locator('form .error, p .error').allInnerTexts())[0]);
}

/** Log in with an account of the users registry: through the form once in a run, after that by its session. */
async function signInAs(world, handle) {
  const page = world.page;
  const user = resolveUser(world, handle);
  if (world.amLoggedIn === handle && same(await currentUser(world), user.username)) return;
  await dropSession(world);
  const kept = sessions.get(handle);
  if (kept) {
    await world.context.addCookies(kept);
    if (same(await currentUser(world), user.username)) {
      world.amLoggedIn = handle;
      // An admin page that is open draws the menu of the account it loaded with: open it again for this one.
      if (page.url().startsWith(base(world)) && /\/admin(\/|$)/.test(new URL(page.url()).pathname)) await go(world, new URL(page.url()).pathname);
      return;
    }
    sessions.delete(handle);
    await dropSession(world);
  }
  await submitLogin(world, user.username, user.password);
  if (!same(await currentUser(world), user.username)) {
    const said = await loginRefusal(page);
    throw failure(page, `The "${handle}" user could not log in${said ? `: ${said}` : '.'}`, { hint: `Check its username and password in worldParameters.users; the build of the site makes the account "${user.username}".` });
  }
  const host = new URL(base(world)).hostname;
  sessions.set(handle, (await world.context.cookies()).filter((c) => host.endsWith(c.domain.replace(/^\./, ''))));
  world.amLoggedIn = handle;
}

/** The menu names the admin's side menu offers this account. */
async function menuNames(page) {
  return page.locator('.menu a').evaluateAll((links) => links.map((a) => a.textContent.replace(/\s+/g, ' ').trim()).filter(Boolean));
}

module.exports = {
  WAIT,
  wait,
  ADMIN_PAGES,
  failure,
  friendly,
  base,
  url,
  until,
  click,
  gotoUrl,
  ifShown,
  fold,
  holds,
  same,
  exactly,
  quoted,
  items,
  resolveUser,
  adminReady,
  go,
  adminPath,
  headingOf,
  toasts,
  expectToast,
  modal,
  openModal,
  confirmDialog,
  field,
  setField,
  choose,
  rowsNamed,
  rowNamed,
  columnTexts,
  expectRow,
  apiGet,
  currentUser,
  dropSession,
  submitLogin,
  loginRefusal,
  signInAs,
  menuNames,
};
