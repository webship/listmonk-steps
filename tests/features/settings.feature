@settings @mail
Feature: The settings and the mail server
  As the administrator
  I want the site to send its mail through the mail server I chose
  So that every letter leaves the way I set

  Background:
    Given I am a logged in user with the "administrator" user

  Scenario: The mail goes to the project's own mail catcher
    When I open the "SMTP" tab of the settings
    Then the mail server 1 should be enabled
    And the mail server 2 should not be enabled
    When I test the mail server 1 by sending to "webship-smtp@example.com"
    Then the admin should confirm "Test message sent"
    And an email to "webship-smtp@example.com" with the subject "Test connection" should arrive
    When I open the newest email to "webship-smtp@example.com" with the subject "Test connection"
    And the email should be from "noreply@example.com"

  @js-off
  Scenario: A setting changed, saved and put back
    When I open the "General" tab of the settings
    Then the settings field "Default `from` email" should hold "Webship test <noreply@example.com>"
    And the settings field "Enable public subscription page" should hold "on"
    When I set the settings field "Site name" to "Webship test letters"
    And I save the settings and wait for the reload
    And I open the "General" tab of the settings
    Then the settings field "Site name" should hold "Webship test letters"
    When I set the settings field "Site name" to "Mailing list"
    And I save the settings and wait for the reload
    And I open the "General" tab of the settings
    Then the settings field "Site name" should hold "Mailing list"
