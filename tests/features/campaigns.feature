@campaigns
Feature: Campaigns
  As an editor of the newsletters
  I want to write a campaign, check it, test it, schedule it and send it
  So that a letter goes out the way it was meant

  Background:
    Given I am a logged in user with the "editor" user

  Scenario: A campaign written, previewed and tested
    When I create the campaign "Webship test Spring news" with the subject "Webship test: spring news" for the list "Default list"
    And I write the campaign content "Hello {{ .Subscriber.FirstName }}, spring is here."
    And I choose the template "Default campaign template" for the campaign
    Then the admin should confirm "\"Webship test Spring news\" updated"
    When I preview the campaign
    Then the mail preview should show "Hello Demo, spring is here."
    And the mail preview should show "Unsubscribe"
    And the mail preview should not show "{{ .Subscriber.FirstName }}"
    When I close the mail preview
    And I send a test of the campaign to "john@example.com"
    Then the admin should confirm "Test message sent"
    And an email to "john@example.com" with the subject "Webship test: spring news" should arrive
    When I open the newest email to "john@example.com" with the subject "Webship test: spring news"
    And the email text should contain "Hello John, spring is here."
    When I delete the campaign "Webship test Spring news"
    Then the admin should confirm "\"Webship test Spring news\" deleted"
    And the list of campaigns should not show "Webship test Spring news"

  @js-off
  Scenario: A test goes only to addresses of subscribers
    When I create the campaign "Webship test Offers" with the subject "Webship test: offers" for the list "Default list"
    And I write the campaign content "Two made-up offers."
    And I send a test of the campaign to "webship-nobody@example.com"
    Then the admin should refuse with "No known subscribers to test."
    And no email to "webship-nobody@example.com" should arrive
    When I delete the campaign "Webship test Offers"
    Then the list of campaigns should not show "Webship test Offers"

  Scenario: A campaign scheduled, taken off the schedule, then sent
    When I create the campaign "Webship test Digest" with the subject "Webship test: digest" for the list "Default list"
    And I write the campaign content "A made-up digest for {{ .Subscriber.FirstName }}."
    And I schedule the campaign for "2030-12-25 10:00"
    Then the campaign "Webship test Digest" should be scheduled
    When I unschedule the campaign "Webship test Digest"
    Then the campaign "Webship test Digest" should be draft
    When I start the campaign "Webship test Digest"
    Then the campaign "Webship test Digest" should be finished
    And the "Sent" count of the campaign "Webship test Digest" should be "1 / 1"
    And the "Bounces" count of the campaign "Webship test Digest" should be "0"
    And an email to "john@example.com" with the subject "Webship test: digest" should arrive
    When I open the newest email to "john@example.com" with the subject "Webship test: digest"
    And the email text should contain "A made-up digest for John."
    When I delete the campaign "Webship test Digest"
    Then the list of campaigns should not show "Webship test Digest"
