@must-fail
Feature: Assertions that must fail
  Each scenario asserts something that is not true on the test site, at its last step; the steps before it pass.
  tests/check-must-fail.js runs them and checks that each fails with the message its description announces, and a
  hint. They only read the site.

  Scenario: A login refused that was not
    Fails with: The login was not refused with "Invalid login or password".
    When I log in with the "editor" user
    Then the login should be refused with "Invalid login or password"

  Scenario: The session of another account
    Fails with: The session is not the "editor" user's.
    Given I am a logged in user with the "administrator" user
    Then I should be logged in as "editor"

  Scenario: A menu entry the role does not allow
    Fails with: The admin menu does not offer "Settings".
    Given I am a logged in user with the "viewer" user
    Then the admin menu should offer "Settings"

  Scenario: A refusal the administrator never gets
    Fails with: The admin did not deny access with "permission denied: settings:get".
    Given I am a logged in user with the "administrator" user
    When I go to the "Settings" page of the admin
    Then the admin should deny access with "permission denied: settings:get"

  Scenario: The first-run form of a site that has its accounts
    Fails with: The site does not show its first-run form.
    Given I am not logged in
    Then I should see the first-run form

  Scenario: The wrong heading
    Fails with: The admin page is titled "Lists", not "Campaigns".
    Given I am a logged in user with the "viewer" user
    When I go to the "All lists" page of the admin
    Then the admin page should be titled "Campaigns"

  Scenario: The wrong count
    Fails with: The admin page counts 2 items, not 5.
    Given I am a logged in user with the "viewer" user
    When I go to the "All lists" page of the admin
    Then the admin page should count 5 items

  Scenario: A message no action gave
    Fails with: The admin did not confirm "created".
    Given I am a logged in user with the "viewer" user
    When I go to the "All lists" page of the admin
    Then the admin should confirm "created"

  Scenario: A list that is not there
    Fails with: The table shows no "Webship nothing".
    Given I am a logged in user with the "viewer" user
    Then the list of mailing lists should show "Webship nothing"

  Scenario: The wrong type of a list
    Fails with: The mailing list "Default list" is "Private Single opt-in", not public.
    Given I am a logged in user with the "viewer" user
    Then the mailing list "Default list" should be public

  Scenario: The wrong number of subscribers
    Fails with: The mailing list "Default list" has 1 subscriber(s), not 5.
    Given I am a logged in user with the "viewer" user
    Then the mailing list "Default list" should have 5 subscribers

  Scenario: A subscriber blocklisted that is not
    Fails with: The subscriber "john@example.com" is not blocklisted.
    Given I am a logged in user with the "viewer" user
    Then the subscriber "john@example.com" should be blocklisted

  Scenario: A subscription that is not there
    Fails with: The subscriber "john@example.com" is not on the list "Opt-in list".
    Given I am a logged in user with the "viewer" user
    Then the subscriber "john@example.com" should be confirmed on the list "Opt-in list"

  Scenario: The wrong attribute
    Fails with: The subscriber "john@example.com" has the attribute "city" set to "Bengaluru", not "Amman".
    Given I am a logged in user with the "administrator" user
    Then the subscriber "john@example.com" should have the attribute "city" set to "Amman"

  Scenario: A campaign sent that was not
    Fails with: The campaign "Test campaign" is "Draft", not "finished".
    Given I am a logged in user with the "viewer" user
    Then the campaign "Test campaign" should be finished

  Scenario: The wrong numbers of a campaign
    Fails with: The "Sent" count of the campaign "Test campaign" is "0 / 0", not "1 / 1".
    Given I am a logged in user with the "viewer" user
    Then the "Sent" count of the campaign "Test campaign" should be "1 / 1"

  Scenario: A preview without the text
    Fails with: The preview does not show "Nothing like this".
    Given I am a logged in user with the "administrator" user
    When I open the campaign "Test campaign"
    And I preview the campaign
    Then the mail preview should show "Nothing like this"

  Scenario: The wrong default template
    Fails with: The template "Default archive template" is not the default.
    Given I am a logged in user with the "viewer" user
    Then the template "Default archive template" should be the default

  Scenario: The wrong type of a template
    Fails with: The template "Default campaign template" is of the type "Campaign / HTML", not "Transactional".
    Given I am a logged in user with the "viewer" user
    Then the template "Default campaign template" should be of the type "Transactional"

  Scenario: A private list on the public form
    Fails with: The subscription form does not offer the list "Default list".
    Given I am not logged in
    Then the subscription form should offer the list "Default list"

  Scenario: The wrong answer page
    Fails with: The page is "Subscribe"
    Given I am not logged in
    When I go to the public subscription form
    Then the public page "Confirmed" should say "Subscribed successfully."

  Scenario: A mail server that is off
    Fails with: The mail server 2 is not enabled.
    Given I am a logged in user with the "administrator" user
    When I open the "SMTP" tab of the settings
    Then the mail server 2 should be enabled

  Scenario: The wrong value of a setting
    Fails with: The setting "Site name" is "Mailing list", not "Newsletters".
    Given I am a logged in user with the "administrator" user
    When I open the "General" tab of the settings
    Then the settings field "Site name" should hold "Newsletters"

  Scenario: The wrong role of an account
    Fails with: The account "editor" has the role "Webship editor", not "Super Admin".
    Given I am a logged in user with the "administrator" user
    Then the list of users should show "editor" with the role "Super Admin"

  Scenario: A permission a role does not have
    Fails with: The user role "Webship viewer" does not allow "settings:manage".
    Given I am a logged in user with the "administrator" user
    Then the user role "Webship viewer" should allow "settings:manage"
