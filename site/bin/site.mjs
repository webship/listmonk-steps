#!/usr/bin/env node
// The site script of the step pack: it sets a fresh newsletter manager up for the suite, waits for it, and counts what
// it holds. Node.js 24, no dependencies. It runs where the server answers on SERVER_URL (the web container of the DDEV
// project, by default: http://127.0.0.1:9000).
//
//   node bin/site.mjs wait     wait until the server answers its health check
//   node bin/site.mjs settings  sign in as the administrator and set the site's address (Root URL), a made-up sender
//                               (noreply@example.com) and the first mail server pointed at the mail catcher
//                               (MAIL_HOST:MAIL_PORT, by default 127.0.0.1:1025, where every DDEV web container has
//                               one), every other mail server off; the server reloads (idempotent)
//   node bin/site.mjs accounts  the user roles "Webship editor" and "Webship viewer" and the accounts editor and
//                               viewer (administrator is made by the installer); an account that is there stays
//   node bin/site.mjs setup     settings, then accounts: what the suite needs
//   node bin/site.mjs cancel    delete the accounts editor and viewer (the roles and the administrator stay)
//   node bin/site.mjs counts    one line per kind of thing the site holds, to compare runs
//
// The password of the accounts is read from the file .site-password next to bin/ (made by the build script, readable
// by its owner only) and never printed. SITE_URL is the address a visitor uses (for the links in the mails).

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SERVER = (process.env.SERVER_URL || 'http://127.0.0.1:9000').replace(/\/+$/, '');
const SITE_URL = (process.env.SITE_URL || SERVER).replace(/\/+$/, '');
const MAIL_HOST = process.env.MAIL_HOST || '127.0.0.1';
const MAIL_PORT = Number(process.env.MAIL_PORT || 1025);

// The roles and accounts of the suite (cucumber.js lists the same handles).
const ROLES = {
  'Webship editor': [
    'lists:get_all', 'lists:manage_all',
    'subscribers:get', 'subscribers:get_all', 'subscribers:manage', 'subscribers:import',
    'campaigns:get', 'campaigns:get_all', 'campaigns:get_analytics', 'campaigns:manage', 'campaigns:manage_all', 'campaigns:send',
    'templates:get', 'templates:manage', 'media:get', 'media:manage', 'bounces:get',
  ],
  'Webship viewer': ['lists:get_all', 'subscribers:get', 'subscribers:get_all', 'campaigns:get', 'campaigns:get_all', 'templates:get'],
};
const ACCOUNTS = [
  { username: 'editor', name: 'Editor', email: 'editor@example.com', role: 'Webship editor' },
  { username: 'viewer', name: 'Viewer', email: 'viewer@example.com', role: 'Webship viewer' },
];

function password() {
  const file = process.env.SITE_PASSWORD_FILE || join(HERE, '..', '.site-password');
  if (!existsSync(file)) throw new Error(`No password file at ${file}: the build script writes it.`);
  return readFileSync(file, 'utf8').trim();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function healthy() {
  try { return (await fetch(`${SERVER}/health`)).ok; } catch { return false; }
}

async function wait(budget = 120000) {
  const end = Date.now() + budget;
  while (Date.now() < end) {
    if (await healthy()) return;
    await sleep(1000);
  }
  throw new Error(`The server did not answer at ${SERVER}/health.`);
}

// A session of the administrator: the login form's nonce, then the form posted, as a browser does.
async function signIn(username, secret) {
  const form = await fetch(`${SERVER}/admin/login`, { redirect: 'manual' });
  const html = await form.text();
  const nonce = (html.match(/name="nonce" value="([^"]*)"/) || [])[1] || '';
  const cookies = (form.headers.getSetCookie ? form.headers.getSetCookie() : []).map((c) => c.split(';')[0]);
  const body = new URLSearchParams({ username, password: secret, nonce, next: '/admin' });
  const res = await fetch(`${SERVER}/admin/login`, {
    method: 'POST', redirect: 'manual', body,
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie: cookies.join('; ') },
  });
  const session = (res.headers.getSetCookie ? res.headers.getSetCookie() : []).map((c) => c.split(';')[0]).filter((c) => !/=$/.test(c));
  if (res.status !== 302 || !session.length) throw new Error(`The administrator could not sign in (HTTP ${res.status}).`);
  return [...cookies, ...session].join('; ');
}

function api(cookie) {
  return async (method, path, data) => {
    const res = await fetch(`${SERVER}${path}`, {
      method,
      headers: { cookie, 'content-type': 'application/json' },
      body: data === undefined ? undefined : JSON.stringify(data),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${path}: HTTP ${res.status} ${text.slice(0, 200)}`);
    return text ? JSON.parse(text).data : null;
  };
}

async function settings() {
  await wait();
  const secret = password();
  const call = api(await signIn('administrator', secret));
  // The settings: the site's address, a made-up sender, and the mail catcher as the only mail server.
  const current = await call('GET', '/api/settings');
  const smtp = (current.smtp || []).map((s, i) => (i === 0
    ? { ...s, enabled: true, host: MAIL_HOST, port: MAIL_PORT, auth_protocol: 'none', username: '', password: '', tls_type: 'none', tls_skip_verify: true }
    : { ...s, enabled: false }));
  const wanted = { 'app.root_url': SITE_URL, 'app.from_email': 'Webship test <noreply@example.com>', 'app.check_updates': false };
  const changed = Object.entries(wanted).some(([k, v]) => current[k] !== v)
    || JSON.stringify((current.smtp || []).map((s) => [s.enabled, s.host, s.port])) !== JSON.stringify(smtp.map((s) => [s.enabled, s.host, s.port]));
  if (!changed) { console.log('Settings: as the suite needs them.'); return; }
  await call('PUT', '/api/settings', { ...current, ...wanted, smtp });
  console.log(`Settings: Root URL ${SITE_URL}, sender noreply@example.com, mail server ${MAIL_HOST}:${MAIL_PORT} (the server reloads)`);
  await sleep(1500);
  await wait();
}

async function accounts() {
  await wait();
  const secret = password();
  const call = api(await signIn('administrator', secret));
  const roles = await call('GET', '/api/roles/users');
  const roleId = {};
  for (const [name, permissions] of Object.entries(ROLES)) {
    const have = roles.find((r) => r.name === name);
    roleId[name] = have ? have.id : (await call('POST', '/api/roles/users', { name, permissions })).id;
    if (!have) console.log(`User role: ${name}`);
  }
  const users = await call('GET', '/api/users');
  for (const a of ACCOUNTS) {
    if (users.some((u) => u.username === a.username)) { console.log(`Account: ${a.username} (there already)`); continue; }
    await call('POST', '/api/users', {
      username: a.username, name: a.name, email: a.email, type: 'user', status: 'enabled',
      password_login: true, password: secret, user_role_id: roleId[a.role], list_role_id: null,
    });
    console.log(`Account: ${a.username} (${a.role})`);
  }
}

async function cancel() {
  await wait();
  const call = api(await signIn('administrator', password()));
  const users = await call('GET', '/api/users');
  for (const a of ACCOUNTS) {
    const u = users.find((x) => x.username === a.username);
    if (!u) { console.log(`Account: ${a.username} (not there)`); continue; }
    await call('DELETE', `/api/users/${u.id}`);
    console.log(`Account deleted: ${a.username}`);
  }
}

async function counts() {
  await wait();
  const call = api(await signIn('administrator', password()));
  const total = async (path) => (await call('GET', path)).total;
  const lines = [
    `lists ${await total('/api/lists?per_page=1')}`,
    `subscribers ${await total('/api/subscribers?per_page=1')}`,
    `campaigns ${await total('/api/campaigns?per_page=1')}`,
    `templates ${(await call('GET', '/api/templates')).length}`,
    `users ${(await call('GET', '/api/users')).map((u) => u.username).sort().join(',')}`,
    `user roles ${(await call('GET', '/api/roles/users')).map((r) => r.name).sort().join(',')}`,
    `list roles ${(await call('GET', '/api/roles/lists')).length}`,
  ];
  console.log(lines.join('\n'));
}

const command = process.argv[2];
try {
  if (command === 'wait') await wait();
  else if (command === 'settings') await settings();
  else if (command === 'accounts') await accounts();
  else if (command === 'setup') { await settings(); await accounts(); console.log('The site is set up for the suite.'); }
  else if (command === 'cancel') await cancel();
  else if (command === 'counts') await counts();
  else { console.error('Usage: node bin/site.mjs wait|settings|accounts|setup|cancel|counts'); process.exit(2); }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
