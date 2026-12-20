@lists
Feature: Mailing lists
  As an editor of the newsletters
  I want public and private lists with single or double opt-in
  So that people subscribe to the right letters

  Background:
    Given I am a logged in user with the "editor" user

  Scenario: A public double opt-in list is offered on the subscription form, a private one is not
    When I create the public double opt-in mailing list "Webship test News" tagged "webship, news" described as "A made-up weekly letter"
    Then the admin should confirm "\"Webship test News\" created"
    And the list of mailing lists should show "Webship test News"
    And the mailing list "Webship test News" should be public
    And the mailing list "Webship test News" should be double opt-in
    And the mailing list "Webship test News" should have 0 subscribers
    And the subscription form should offer the list "Webship test News"
    When I make the mailing list "Webship test News" private
    Then the admin should confirm "\"Webship test News\" updated"
    And the mailing list "Webship test News" should be private
    And the subscription form should not offer the list "Webship test News"
    When I delete the mailing list "Webship test News"
    Then the admin should confirm "\"Webship test News\" deleted"
    And the list of mailing lists should not show "Webship test News"

  Scenario: A private single opt-in list, found by a search
    When I create the private single opt-in mailing list "Webship test Staff"
    Then the mailing list "Webship test Staff" should be private
    And the mailing list "Webship test Staff" should be single opt-in
    When I search the mailing lists for "Webship test"
    Then the list of mailing lists should show "Webship test Staff"
    And the list of mailing lists should not show "Default list"
    When I make the mailing list "Webship test Staff" double opt-in
    Then the mailing list "Webship test Staff" should be double opt-in
    When I delete the mailing list "Webship test Staff"
    Then the list of mailing lists should not show "Webship test Staff"
