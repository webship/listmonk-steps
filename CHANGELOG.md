# Changelog

## 2.0.1 (2026-12-21)

- Every wait follows the webship-js steps standard (#3): its length comes from the configuration (webship-js's
  `waitBudget`, and `worldParameters.newsletter.sendWait` and `.refresh` for a mail sent and a running campaign)
  instead of times written in the code; the waits for a value use webship-js's `eventually` instead of a loop with a
  pause; clicks go through `clickLocator`, which says why a click could not happen; pages open through `gotoUrl`;
  the accounts come from webship-js's `resolveUser`; an optional question or overlay is waited for with `ifShown`.
  `WAIT` stays exported (deprecated; use `wait(world, kind)`). Every step phrase is unchanged.

## 2.0.0

- First release: steps for an open-source newsletter and mailing list manager, by the roles of the people who run it:
  the first-run form of a fresh install, the login, logging out and what each role may see; mailing lists (public or
  private, single or double opt-in, changed, searched, counted, deleted); subscribers (added with lists and
  attributes, searched, their subscriptions, blocklisted, deleted, a taken address refused, imported from a CSV file);
  campaigns (written in Markdown, a template, previewed, a test mail, scheduled and unscheduled, started and followed
  until sent, their state and numbers, deleted); templates (made, refused without the place of the content,
  previewed, made the default, deleted); the public subscription form, the double opt-in page and a reader's
  preferences page; the settings (tabs, fields, saved while the server reloads, the mail servers and their test); the
  users and the user roles. The mails are read in the project's mail catcher with the email pack it brings. A build
  script for a DDEV project (the official release, PostgreSQL, the sample data, three accounts by role), features,
  must-fail checks and CI on Node.js 24 and 26.
