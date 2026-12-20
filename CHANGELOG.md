# Changelog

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
