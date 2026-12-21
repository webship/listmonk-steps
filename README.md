<p align="center"><img src="https://raw.githubusercontent.com/webship/listmonk-steps/2.0.x/assets/logo.svg" alt="listmonk logo" width="128"></p>

# listmonk-steps

[![Test](https://github.com/webship/listmonk-steps/actions/workflows/test.yml/badge.svg)](https://github.com/webship/listmonk-steps/actions/workflows/test.yml)

<!-- links:start -->
**Links:** [npm](https://www.npmjs.com/package/@webship-js/listmonk-steps) · [GitHub](https://github.com/webship/listmonk-steps) · [Issues](https://github.com/webship/listmonk-steps/issues) · [Changelog](https://github.com/webship/listmonk-steps/blob/2.0.x/CHANGELOG.md) · [Webship-js](https://webship.co/docs/webship-js/2.0.x)
<!-- links:end -->

Cucumber step definitions for testing listmonk, the open-source newsletter and mailing list manager, with
[webship-js](https://webship.co/docs/webship-js/2.0.x), a BDD browser automation harness built on Playwright and
Cucumber-js. The pack covers what the people who run the newsletters do, by their roles:

- **the session**: the first-run form of a fresh install (its first administrator), the login and its refusal,
  logging out, who the session is, and what each role's menu offers or refuses;
- **mailing lists**: public or private, single or double opt-in, tags and a description, changed, searched, their
  subscribers counted, deleted;
- **subscribers**: added with lists and attributes, searched, their subscriptions (unconfirmed, confirmed,
  unsubscribed), blocklisted, deleted one by one or all those a search found, a taken address refused, and imported
  from a CSV file of made-up people;
- **campaigns**: written for a list (Markdown content, a template), previewed, tested (a test mail goes only to
  subscribers), scheduled and taken off the schedule, started and followed until sent, their state and numbers
  (views, clicks, sent, bounces), deleted;
- **templates**: made with their HTML (and refused without the place of the content), previewed, made the default,
  deleted;
- **the public pages**: the subscription form and the lists it offers, a subscription and its refusal, the double
  opt-in page and "Confirmed", and a reader's preferences page (unsubscribe);
- **the settings**: their tabs and fields, a setting changed, saved (the server reloads) and put back, the mail servers
  (on or off, host and port) and their own test;
- **users and roles**: the accounts and their user roles, a user role made with its permissions, read and deleted.

The mails (the opt-in mail, a campaign, a test, the mail server's test) are read in the project's mail catcher with
the email pack [`@webship-js/mailpit-steps`](https://github.com/webship/mailpit-steps), which this pack brings and
loads beside its own steps: `Then an email to "…" with the subject "Confirm subscription" should arrive`, `When I
follow the link "Confirm subscription" in the email`. Mail never leaves the project.

The admin is a single-page application. Every step waits for its own signals: the loading overlay, the server's answer
to the action, and the message (green or red) at the top of the page that answers every save; a campaign is followed
until its state changes. No step waits on the clock. Each wait has a ceiling from the configuration: webship-js's
`worldParameters.timeouts` (`step` 10 s for what a step waits to see, `page` 30 s for a page or an answer of the
server; `WEBSHIP_WAIT_STEP` and `WEBSHIP_WAIT_PAGE` win), and the pack's own `worldParameters.newsletter`: `sendWait`
(seconds; a mail sent, a campaign that runs; `WEBSHIP_NEWSLETTER_SEND_WAIT`, the page length by default) and `refresh`
(seconds; how often a step that follows a running campaign opens its page again; `WEBSHIP_NEWSLETTER_REFRESH`, the
lookup length by default).

## The steps to know first

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in with an account of `worldParameters.users` (once per run, then by its session) |
| `When I go to the "All lists" page of the admin` | A page of the admin by its menu name, drawn |
| `Then the admin should confirm "\"Weekly news\" created"` | The green message of a save; `should refuse with "…"` reads the red one |
| `When I create the campaign "Weekly news" with the subject "News" for the list "Default list"` | A draft campaign for a list, its content open |

```gherkin
Scenario: A double opt-in list on the public form
  Given I am a logged in user with the "editor" user
  When I create the public double opt-in mailing list "Weekly news"
  Then the admin should confirm "\"Weekly news\" created"
  And the subscription form should offer the list "Weekly news"
  When I delete the mailing list "Weekly news"
  Then the list of mailing lists should not show "Weekly news"
```

## From nothing to a green run

What the machine needs: Docker, [DDEV](https://ddev.com), git, python3, and Node.js 24 or later with npm. The site
runs in two containers: the web container (capped at 1 GB; the server takes about 50 MB) and PostgreSQL (capped at
512 MB).

**1. The site.** Either way makes the same site: listmonk 6.2.0, its sample data (two lists, two made-up subscribers,
a campaign, the templates), the address of the site and the project's mail catcher in its settings, and three
accounts with the Webship Workspace's shared test password `dD.123123ddd`:

| Handle | Username | Role |
| --- | --- | --- |
| `administrator` | `administrator` | Super Admin (the first account, made by the installer) |
| `editor` | `editor` | `Webship editor`: lists, subscribers (with the import), campaigns (with sending), templates, media; no settings, no users |
| `viewer` | `viewer` | `Webship viewer`: reads lists, subscribers, campaigns and templates |

The pack's own build script (the one CI runs) makes it in a DDEV project:

```bash
git clone https://github.com/webship/listmonk-steps.git
SITE_DIR="$PWD/listmonk-site" listmonk-steps/.github/scripts/build-ddev-site.sh
```

The site answers at `https://listmonksteps.ddev.site`, its mail catcher at `https://listmonksteps.ddev.site:8026`.

In the [Webship Workspace](https://github.com/webship/workspace) (container-based, DDEV by default), its plugin for
this platform builds the same site in a sites folder, with the same accounts, and wires this pack into the testing
setup of the project. A new workspace has the `dev/` sites folder:

```bash
bash core/scripts/plugins.sh --require @webship.co/workspace-listmonk --with-needs
bash core/scripts/plugins.sh --activate listmonk --with-needs
bash core/scripts/plugins.sh --install listmonk
bash dev/cmd-listmonk-project.sh listmonksite --install --add-users
bash dev/cmd-tools-testing.sh listmonksite --run
```

That site answers at `https://listmonksite.ddev.site`.

**2. A test project.**

```bash
mkdir newsletter-tests && cd newsletter-tests
npm init -y
npm install --save-dev webship-js @webship-js/listmonk-steps
npx init-webship-js
```

**3. `cucumber.js`.** Add the email pack's and this pack's step definitions after webship-js's own, and give the
world its parameters:

```javascript
requireModule: ['tsx/cjs'],
require: [
  'node_modules/webship-js/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/mailpit-steps/tests/step-definitions/**/*.js',
  'node_modules/@webship-js/listmonk-steps/tests/step-definitions/**/*.js',
],
tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
worldParameters: {
  launchUrl: process.env.LAUNCH_URL || 'https://listmonksteps.ddev.site',
  // A refused action is a 4xx answer, which the browser logs; those scenarios carry @js-off. The admin also asks for
  // the server's error events every few seconds, which an account without that permission is refused (403): ignored.
  javascript: { mode: 'warn', levels: ['error'], ignore: '403 \\(Forbidden\\) @ \\S*/api/events\\?type=error' },
  // The mail catcher the site sends its mail to (port 8026 of a DDEV project).
  mail: { url: process.env.MAIL_URL || 'https://listmonksteps.ddev.site:8026', wait: 30, quiet: 5, since: 'scenario' },
  users: {
    administrator: { username: 'administrator', password: 'dD.123123ddd', email: 'administrator@example.com', isAdmin: true },
    editor: { username: 'editor', password: 'dD.123123ddd', email: 'editor@example.com' },
    viewer: { username: 'viewer', password: 'dD.123123ddd', email: 'viewer@example.com' },
  },
  // The ceilings of the waits, in ms (webship-js's waitBudget; WEBSHIP_WAIT_LOOKUP, _STEP and _PAGE win).
  timeouts: { lookup: 5000, step: 10000, page: 30000 },
  // A mail sent or a campaign that runs may take longer (seconds), and a running campaign's page is opened again
  // every few seconds.
  newsletter: { sendWait: 40, refresh: 3 },
  // … webship-js's own parameters (minWaitTime, screenshot …)
},
```

This repository's own [`cucumber.js`](cucumber.js) is a whole example.

**4. A feature.** Copy one of the pack's features (they ship in
`node_modules/@webship-js/listmonk-steps/tests/features/`, with the CSV file the import reads in `tests/fixtures/`)
into your `tests/features/`, or write one:

```gherkin
Feature: The double opt-in
  Scenario: A reader subscribes and confirms by mail
    Given I am not logged in
    When I subscribe "reader-1@example.com" named "Reader One" to the list "Opt-in list"
    Then an email to "reader-1@example.com" with the subject "Confirm subscription" should arrive
    When I open the newest email to "reader-1@example.com" with the subject "Confirm subscription"
    And I follow the link "Confirm subscription" in the email
    And I confirm the subscription
    Then the public page "Confirmed" should say "Subscribed successfully."
    Given I am a logged in user with the "editor" user
    When I delete the subscriber "reader-1@example.com"
```

The pack's features use the sample data of a fresh install (`Default list`, `Opt-in list`, `john@example.com`,
`Test campaign`) and the accounts above.

**5. Run.** Set `LAUNCH_URL` to the site's address (the default is the build script's), and `MAIL_URL` to its mail
catcher when it is not at port 8026 of the same address:

```bash
LAUNCH_URL=https://listmonksteps.ddev.site npx cucumber-js
LAUNCH_URL=https://listmonksite.ddev.site npx cucumber-js          # the Workspace's site
npx cucumber-js tests/features/campaigns.feature                   # one feature
```

## Install

```bash
npm install --save-dev webship-js @webship-js/listmonk-steps
```

Then add its steps to `cucumber.js`, after those of webship-js and the email pack, as in
[From nothing to a green run](#from-nothing-to-a-green-run).

In the [Webship Workspace](https://webship.co/docs/webship-workspace/1.0.x) (container-based, DDEV by default), the
[`@webship.co/workspace-listmonk`](https://github.com/webship/workspace-listmonk) plugin builds a site and wires this
pack into its tests: see [its Install section](https://github.com/webship/workspace-listmonk#install).

## Steps

Every step has its examples in its file under [`tests/step-definitions/`](tests/step-definitions).

### The session ([`newsletter-session.steps.js`](tests/step-definitions/newsletter-session.steps.js))

| Step | What it does |
| --- | --- |
| `Given I am a logged in user with the "editor" user` | Logs in with an account of the users registry, by its handle |
| `When I log in with the "editor" user` | The login form with the account's username and password; asserts nothing |
| `When I log in as "editor" with the password "…"` | The login form with what the step gives |
| `Given I am not logged in` | Forgets the browser's session |
| `Then the login should be refused with "Invalid login or password"` | The refusal of the login form |
| `Then I should be logged in as "editor"` / `Then I should not be logged in` | Who the session is, by the site's own profile |
| `When I log out through the account menu` | The account menu's "Logout" |
| `Then I should see the first-run form` / `should not see` | A fresh install's form for its first administrator |
| `When I make the first administrator "administrator" with the email "…" and the password "…"` (`repeated as "…"`) | Fills in and sends the first-run form |
| `Then the first-run form should refuse with "Passwords don't match"` | Its refusal |
| `Then the admin menu should offer "Settings"` / `should not offer` | What the account's role shows in the side menu |
| `Then the admin should deny access with "permission denied: settings:get"` | A page the role does not allow |

### The admin, the settings, users and roles ([`newsletter-admin.steps.js`](tests/step-definitions/newsletter-admin.steps.js))

| Step | What it does |
| --- | --- |
| `When I go to the "All lists" page of the admin` | A page by its menu name (All lists, Forms, All subscribers, Import, Bounces, All campaigns, Create new, Media, Templates, Analytics, Users, User roles, List roles, Settings, Maintenance, Logs) |
| `Then the admin page should be titled "Lists"` | The heading, without its count |
| `Then the admin page should count 2 items` | The count of the heading |
| `Then the admin should confirm "…"` / `Then the admin should refuse with "…"` | The green or red message of the last action |
| `When I open the "SMTP" tab of the settings` | A tab of the settings |
| `Then the settings field "Site name" should hold "Mailing list"` | A setting of the open tab, by its label ("on"/"off" for a switch) |
| `When I set the settings field "Site name" to "…"` | Changes it (kept once saved) |
| `When I save the settings and wait for the reload` | Saves and waits while the server reloads |
| `Then the mail server 1 should be enabled` / `should not be enabled` | A mail server of the SMTP tab, by its place |
| `Then the mail server 1 should send through "127.0.0.1" on the port "1025"` | Its host and port |
| `When I test the mail server 1 by sending to "…"` | Its "Test connection": a test mail |
| `Then the list of users should show "editor" with the role "Webship editor"` | An account and its user role |
| `When I create the user role "…" allowing "campaigns:get, subscribers:get"` | A user role with exactly those permissions |
| `Then the user role "…" should allow "campaigns:send"` / `should not allow` | A permission of a role |
| `Then the list of user roles should show "…"` / `should not show` | The user roles page |
| `When I delete the user role "…"` | Deletes it ("Ok") |

### Mailing lists ([`newsletter-lists.steps.js`](tests/step-definitions/newsletter-lists.steps.js))

| Step | What it does |
| --- | --- |
| `When I create the public double opt-in mailing list "…"` (`tagged "a, b"`, `described as "…"`) | The "New" list form; public or private, single or double opt-in |
| `When I make the mailing list "…" private` | Changes its type (public, private) or opt-in (single opt-in, double opt-in) |
| `Then the list of mailing lists should show "…"` / `should not show` | The lists page |
| `When I search the mailing lists for "…"` | Its search box |
| `Then the mailing list "…" should be public` | Its type or opt-in, as its row shows them |
| `Then the mailing list "…" should have 3 subscribers` | Its count |
| `When I delete the mailing list "…"` | Deletes it ("Ok"); its subscribers stay |

### Subscribers ([`newsletter-subscribers.steps.js`](tests/step-definitions/newsletter-subscribers.steps.js))

| Step | What it does |
| --- | --- |
| `When I add the subscriber "…" with:` (a table: Name, Lists, Attributes, Status, Preconfirm) | The "New" subscriber form |
| `When I close the form without saving` | Closes a form after a refusal |
| `When I search the subscribers for "…"` | Its search box (address or name) |
| `Then the list of subscribers should show "…"` / `should not show` | The subscribers page |
| `Then the subscriber "…" should be unconfirmed on the list "…"` (confirmed, unsubscribed; `should not be on the list`) | A subscription, as its row shows it |
| `Then the subscriber "…" should have the attribute "city" set to "…"` | An attribute of its JSON map |
| `When I blocklist the subscriber "…"` / `Then the subscriber "…" should be blocklisted` | Blocklisting |
| `When I delete the subscriber "…"` / `When I delete the subscribers found for "…"` | One, or all those a search finds |
| `When I import the subscribers of "subscribers.csv" into the list "…"` (`as confirmed`) | The Import page, until it has finished |
| `Then the import should have read "3 / 3" records` | Its count |

### Campaigns and templates ([`newsletter-campaigns.steps.js`](tests/step-definitions/newsletter-campaigns.steps.js))

| Step | What it does |
| --- | --- |
| `When I create the campaign "…" with the subject "…" for the list "…"` | A draft for a list; its content opens |
| `When I open the campaign "…"` | Its page |
| `When I write the campaign content "…"` | Markdown content (template expressions allowed), saved |
| `When I choose the template "…" for the campaign` | Its template, saved |
| `When I preview the campaign` / `When I preview the template "…"` | The rendered mail, for a made-up subscriber |
| `Then the mail preview should show "…"` / `should not show` · `When I close the mail preview` | What it renders |
| `When I send a test of the campaign to "john@example.com"` | Its "Send test" (subscribers only) |
| `When I schedule the campaign for "2030-12-25 10:00"` / `When I unschedule the campaign "…"` | "Send later" and its date |
| `When I start the campaign "…"` | Sends it now |
| `Then the campaign "…" should be finished` (draft, scheduled, running, paused, cancelled) | Its state, followed until it changes |
| `Then the "Sent" count of the campaign "…" should be "1 / 1"` (Views, Clicks, Bounces) | Its numbers |
| `Then the list of campaigns should show "…"` / `should not show` · `When I delete the campaign "…"` | The campaigns page |
| `When I create the campaign template "…" with the HTML:` (or `transactional`) | A template, its HTML as a doc string |
| `Then the list of templates should show "…"` · `Then the template "…" should be of the type "Campaign / HTML"` | The templates page |
| `When I make the template "…" the default` / `Then the template "…" should be the default` | The default for new campaigns |
| `When I delete the template "…"` | Deletes it ("Ok") |

### The public pages ([`newsletter-public.steps.js`](tests/step-definitions/newsletter-public.steps.js))

| Step | What it does |
| --- | --- |
| `When I go to the public subscription form` | The site's public form |
| `Then the subscription form should offer the list "…"` / `should not offer` | Only public lists are offered |
| `When I subscribe "…" named "…" to the list "…"` (`with no name`, `the lists "a, b"`, `to no list`) | Sends the form with those lists ticked |
| `Then the public page "Confirmed" should say "Subscribed successfully."` | The site's answer page: heading and text |
| `When I confirm the subscription` | The opt-in page's button |
| `When I unsubscribe from the list "…" on the preferences page` / `from all mail` | A reader's preferences page |

## Rules of a suite

- **Accounts come from the build**, never from a feature: a feature makes no account and deletes none.
- **What a feature makes, it removes**: the pack's features name everything "Webship test …" (lists, campaigns,
  templates, roles) or `webship-…@example.com` (subscribers), and delete it at their end; the CI checks the site's
  counts after each run.
- **Made-up people only**: addresses at example.com, and mail only to the project's mail catcher.
- **A test mail goes only to subscribers**: send it to one of them (`john@example.com` of the sample data).

## What the site does that a suite meets

- A settings save restarts the server (about three seconds behind a full-page overlay); the session survives it. The
  browser logs the failed requests of that moment: those scenarios carry `@js-off`.
- A refused action answers 4xx, which the browser logs (`@js-off` on those scenarios).
- The admin asks the server for its error events every few seconds, also for an editor or a viewer, whose role may
  not read them: the browser logs a 403 each time. The pack's `cucumber.js` ignores exactly that line.
- The campaigns page follows a running campaign by itself, but not always to the end: the step reads the page again.
- Blocklisting a subscriber unsubscribes it from every list.
- The Import page shows the last import until its "Done" is pressed; the step presses it first.
- The public form takes an address the browser accepts as an email (`x@y` too).
- The opt-in and unsubscribe links of a mail use Settings › Root URL: the build sets it to the site's address.

## Users and roles

listmonk has user roles (permissions over lists, subscribers, campaigns, templates, settings, users …) and list roles
(get or manage, per list). The build makes two user roles and an account in each, beside the Super Admin.

## Test users

`administrator`, `editor` and `viewer`, with the password `dD.123123ddd` (see the table above). `SITE_PASSWORD` gives
them another one, in the build and in `cucumber.js`.

## The test site

[`.github/scripts/build-ddev-site.sh`](.github/scripts/build-ddev-site.sh) makes it in a DDEV project (`generic`,
with PostgreSQL 16):

1. the release of listmonk for the container's architecture, from the project's GitHub releases, checked against the
   release's checksums, served as a daemon of the web container on port 9000 (the router sends the project's address
   to it), its settings from the environment (the project's database);
2. the installer (`--install`), which makes the tables, the sample data and, from the environment, the administrator;
3. the site script [`site/bin/site.mjs`](site/bin/site.mjs) (Node.js, no dependencies): the site's address and a
   made-up sender in the settings, the first mail server pointed at the project's mail catcher (every other one off),
   the two user roles and their accounts.

The password reaches the site script through a file only its owner reads, never a command line. `COUNTS_ONLY=1`
prints what the site holds (lists, subscribers, campaigns, templates, users, roles), to compare two runs;
`FIRST_RUN=1` builds the site with no account, for [`tests/first-run/`](tests/first-run), and `ACCOUNTS_ONLY=1` adds
the settings, roles and accounts afterwards (CI does both).

## Learned from the platform's own tests

listmonk's own end-to-end tests (`frontend/cypress/` of the knadh/listmonk repository, AGPL-3.0) were read for the flows
they cover (lists, subscribers, the import, campaigns, templates, the public form, users and roles, the first-run
form) and for the platform's stable marks (`data-cy`, the cells' `data-label`). Their waits are fixed delays and a
reset of the database between tests; this pack waits on the application's own signals and cleans up after itself.
No code of theirs is in this pack.

## The assertions that must fail

[`tests/must-fail/assertions.feature`](tests/must-fail/assertions.feature) asserts what the test site is not (a
refusal that did not happen, a menu entry a role does not allow, a list's wrong type, a subscriber that is not
blocklisted, a campaign that was not sent, a template that is not the default, a mail server that is off …).
`npm run test:must-fail` runs them and checks that each one fails with its message and a hint, so a step that would
pass anywhere is caught.

## Logo

The logo is the listmonk icon from [Simple Icons](https://simpleicons.org) 16.37.0 (CC0-1.0), in the brand colour the
set lists (#0055D4). listmonk and its logo belong to their owner; the logo is shown only to name the software the pack
tests, and is not covered by the pack's licence.

## Sponsor

Webship-js, its step packs, Webship Workspace and its plugins are free and open source. If they help your team, please [sponsor Webship](https://webship.co/sponsor). Sponsorship keeps them working with every new release of the platforms they test.

## License

MIT, see [LICENSE](LICENSE).
