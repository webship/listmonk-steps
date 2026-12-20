@subscribers
Feature: Subscribers
  As an editor of the newsletters
  I want to add, find, import and blocklist subscribers
  So that each letter reaches the right people and nobody who said no

  Background:
    Given I am a logged in user with the "editor" user

  Scenario: A subscriber with attributes, then blocklisted and deleted
    When I add the subscriber "webship-test-1@example.com" with:
      | Name       | Webship Test One                  |
      | Lists      | Default list                      |
      | Attributes | {"city": "Amman", "plan": "free"} |
    Then the admin should confirm "\"Webship Test One\" created"
    And the list of subscribers should show "webship-test-1@example.com"
    And the subscriber "webship-test-1@example.com" should be unconfirmed on the list "Default list"
    And the subscriber "webship-test-1@example.com" should have the attribute "city" set to "Amman"
    And the subscriber "webship-test-1@example.com" should not be blocklisted
    When I blocklist the subscriber "webship-test-1@example.com"
    Then the admin should confirm "\"Webship Test One\" updated"
    And the subscriber "webship-test-1@example.com" should be blocklisted
    And the subscriber "webship-test-1@example.com" should be unsubscribed on the list "Default list"
    When I delete the subscriber "webship-test-1@example.com"
    Then the admin should confirm "\"Webship Test One\" deleted"
    And the list of subscribers should not show "webship-test-1@example.com"

  @js-off
  Scenario: An address that is taken is refused
    When I add the subscriber "john@example.com" with:
      | Name | A second John |
    Then the admin should refuse with "E-mail already exists."
    When I close the form without saving
    And I search the subscribers for "john@example.com"
    Then the admin page should count 1 item

  Scenario: Made-up subscribers imported from a CSV file
    When I import the subscribers of "subscribers.csv" into the list "Default list"
    Then the import should have read "3 / 3" records
    When I search the subscribers for "webship-import"
    Then the admin page should count 3 items
    And the subscriber "webship-import-2@example.com" should have the attribute "plan" set to "pro"
    And the subscriber "webship-import-1@example.com" should be unconfirmed on the list "Default list"
    And the subscriber "webship-import-1@example.com" should not be on the list "Opt-in list"
    When I delete the subscribers found for "webship-import"
    Then the admin should confirm "3 subscriber(s) deleted"
    And the list of subscribers should not show "webship-import-1@example.com"
