// A feature file, a scenario (file:line), a folder or a rerun file named on
// the command line of cucumber-js runs alone: `npx cucumber-js
// tests/features/friends.feature`. cucumber-js 12 adds the paths of the command
// line to the `paths` of this file instead of using them alone, so `paths` is
// left empty when the command line names any, as in webship-js.
const OPTIONS_WITH_A_VALUE = new Set([
  '-c', '--config', '-f', '--format', '--format-options', '--i18n-keywords',
  '-i', '--import', '-l', '--loader', '--language', '--name', '--order',
  '-p', '--profile', '--parallel', '--plugin', '--plugin-options',
  '-r', '--require', '--require-module', '--retry', '--retry-tag-filter',
  '--shard', '-t', '--tags', '--world-parameters',
]);

function commandLinePaths() {
  // Only when cucumber-js itself runs, not when another script reads this file.
  if (!/cucumber(-js|\.js)?$/.test(String(process.argv[1] || ''))) return [];
  const args = process.argv.slice(2);
  const paths = [];
  for (let i = 0; i < args.length; i += 1) {
    if (args[i].startsWith('-')) {
      if (OPTIONS_WITH_A_VALUE.has(args[i])) i += 1;
    } else {
      paths.push(args[i]);
    }
  }
  return paths;
}

// The default is the local DDEV project that .github/scripts/build-ddev-site.sh
// builds (project "listmonksteps"), never a site of somebody else: the suite
// makes lists, subscribers, campaigns, templates and roles named "Webship test
// …" and removes them again; it sends mail only to the made-up addresses of
// example.com, which the site's mail catcher keeps. LAUNCH_URL points it at
// another site.
const launchUrl = (process.env.LAUNCH_URL || 'https://listmonksteps.ddev.site').replace(/\/+$/, '');

// The password of the accounts: the Webship Workspace's shared test password, which the build gives every account.
const password = process.env.SITE_PASSWORD || 'dD.123123ddd';

module.exports = {
  default: {
    // The step timeout is webship-js's (45 s, set when it loads): WEBSHIP_STEP_TIMEOUT=<milliseconds> changes it; a `timeout` key here is ignored.
    requireModule: ['tsx/cjs'],
    require: [
      'node_modules/webship-js/tests/step-definitions/**/*.js',          // Webship-js core step definitions (auto HTML report on exit; disable: WEBSHIP_REPORT_DISABLE=1).
      'node_modules/@webship-js/mailpit-steps/tests/step-definitions/**/*.js', // The email pack: the mail catcher (opt-in and test mails).
      'tests/step-definitions/**/*.js',                                  // This pack (a project lists node_modules/@webship-js/listmonk-steps/tests/step-definitions/**/*.js instead).
    ],
    // FEATURES=tests/features/lists.feature,tests/features/campaigns.feature runs a subset too.
    paths: process.env.FEATURES ? process.env.FEATURES.split(',') : (commandLinePaths().length ? [] : ['tests/features/**/*.feature']),
    // CUCUMBER_TAGS=@campaigns runs a lane. The default leaves out work in progress and the assertions that must fail
    // (tests/check-must-fail.js runs them).
    tags: process.env.CUCUMBER_TAGS || 'not @wip and not @must-fail',
    format: [
      '@cucumber/pretty-formatter',
      // REPORT_NAME=must-fail keeps the report of another run (tests/check-must-fail.js) apart.
      `json:tests/reports/${process.env.REPORT_NAME || 'cucumber_report'}.json`,
    ],
    formatOptions: {
      // Colours follow the terminal (GitHub Actions counts as one); FORCE_COLOR=1
      // or FORCE_COLOR=0 sets them. cucumber-js 12 deprecated `colorsEnabled`.
      theme: {
        'feature keyword': ['bold', 'blue'],
        'feature name': ['blue', 'underline'],
        'feature description': ['blueBright'],
        'scenario keyword': ['bold', 'magenta'],
        'scenario name': ['magenta', 'underline'],
        'step keyword': ['bold', 'green'],
        'step text': ['greenBright', 'italic'],
      },
    },
    worldParameters: {
      launchUrl,
      // Video of the browser: 'off', 'on', 'on-failure' or 'tag' (scenarios tagged @video; @no-video opts out).
      video: { mode: process.env.WEBSHIP_VIDEO || 'off', dir: './videos', size: { width: 1280, height: 720 }, filenamePattern: '{datetime}.{feature_file}.{scenario}.{status}.{ext}' },
      // JavaScript errors the page raises: 'warn' reports them, 'fail' fails the scenario, 'off' ignores them;
      // @js-fail, @js-warn and @js-off per scenario.
      // The admin asks the server for its error events every few seconds, also for an account whose role may not read
      // them (editor, viewer): the browser logs each 403. That is left out; nothing else is. A refused action (a 4xx
      // answer) and a settings save (the server restarts) are logged too: those scenarios carry @js-off.
      javascript: { mode: process.env.WEBSHIP_JS_ERROR_MODE || 'warn', levels: ['error'], ignore: '403 \\(Forbidden\\) @ \\S*/api/events\\?type=error', beforeScenario: false, afterScenario: true },
      // The mail catcher the site sends its mail to (the email pack reads it): by default port 8026 of the site,
      // where a DDEV project serves it; MAIL_URL names another.
      mail: {
        url: process.env.MAIL_URL || `${launchUrl}:8026`,
        wait: Number(process.env.MAIL_WAIT || 30),
        quiet: Number(process.env.MAIL_QUIET || 5),
        since: process.env.MAIL_SINCE || 'scenario',
        slack: Number(process.env.MAIL_SLACK || 0),
      },
      // The accounts of the site, by handle. They are configuration, not test data: the build makes them
      // (.github/scripts/build-ddev-site.sh, or the Webship Workspace's builder) and a feature never makes or deletes
      // one. administrator: the first account, with every permission; editor: the role "Webship editor" (lists,
      // subscribers, campaigns, templates, no settings and no users); viewer: the role "Webship viewer" (reads only).
      // The ceilings of the waits, in ms (webship-js's waitBudget; WEBSHIP_WAIT_LOOKUP, _STEP and _PAGE win): step for
      // what a step waits to see, page for a page or an answer of the server.
      timeouts: { lookup: 5000, step: 10000, page: 30000 },
      // The pack's own lengths, in seconds: sendWait for a mail sent or a campaign that runs
      // (WEBSHIP_NEWSLETTER_SEND_WAIT), refresh for how often a running campaign's page is opened again
      // (WEBSHIP_NEWSLETTER_REFRESH).
      newsletter: { sendWait: 40, refresh: 3 },
      users: {
        administrator: { username: 'administrator', password, email: 'administrator@example.com', name: 'Administrator', isAdmin: true },
        editor: { username: 'editor', password, email: 'editor@example.com', name: 'Editor' },
        viewer: { username: 'viewer', password, email: 'viewer@example.com', name: 'Viewer' },
      },
      minWaitTime: {
        page: 3000,
        before_scenario: 0,
        after_scenario: 0,
        before_step: 0,
        after_step: 0,
      },
      selectors: {
        css: {},
        xpath: {},
        filesPath: './tests/selectors/',
        files: [],
        offset: 60,
        breakpoints: {
          xs:   { width: 375,  height: 667  },
          sm:   { width: 576,  height: 800  },
          md:   { width: 768,  height: 1024 },
          lg:   { width: 992,  height: 768  },
          xl:   { width: 1200, height: 900, default: true },
          xxl:  { width: 1400, height: 900  },
          xxxl: { width: 1920, height: 1080 },
        },
      },
      screenshot: {
        dir: './screenshots',
        purge: false,
        onFailed: true,
        onEveryStep: false,
        alwaysFullscreen: false,
        failedPrefix: 'failed_',
        filenamePattern: '{datetime}.{feature_file}.feature_{step_line}.{ext}',
        filenamePatternFailed: '{failed_prefix}{datetime}.{feature_file}.feature_{step_line}.{ext}',
        infoTypes: '',
      },
    },
  },
};
