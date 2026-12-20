@public @mail
Feature: The public subscription form and the double opt-in
  As a reader
  I want to subscribe on the site and confirm by mail
  So that I get the letters I asked for, and can stop them

  Scenario: Subscribe, confirm by the mail's link, then unsubscribe
    Given I am not logged in
    When I go to the public subscription form
    Then the subscription form should offer the list "Opt-in list"
    And the subscription form should not offer the list "Default list"
    When I subscribe "webship-optin-1@example.com" named "Webship Optin One" to the list "Opt-in list"
    Then the public page "Subscribe" should say "An e-mail has been sent to you to confirm your subscription(s)."
    And an email to "webship-optin-1@example.com" with the subject "Confirm subscription" should arrive
    When I open the newest email to "webship-optin-1@example.com" with the subject "Confirm subscription"
    And the email text should contain "You have been added to the following lists"
    When I follow the link "Confirm subscription" in the email
    Then the public page "Confirm" should say "Opt-in list"
    When I confirm the subscription
    Then the public page "Confirmed" should say "Subscribed successfully."
    When I follow the link "Unsubscribe" in the email
    Then the public page "Manage preferences" should say "Uncheck lists to unsubscribe from them."
    When I unsubscribe from all mail on the preferences page
    Given I am a logged in user with the "editor" user
    Then the subscriber "webship-optin-1@example.com" should be unsubscribed on the list "Opt-in list"
    When I delete the subscriber "webship-optin-1@example.com"
    Then the list of subscribers should not show "webship-optin-1@example.com"

  @js-off
  Scenario: A subscription with no list is refused
    Given I am not logged in
    When I subscribe "webship-optin-2@example.com" named "Webship Optin Two" to no list
    Then the public page "Error" should say "No valid lists selected to subscribe."
    And no email to "webship-optin-2@example.com" should arrive
