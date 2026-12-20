@first-run
Feature: The first run of a fresh install
  As the person who installs the site
  I want to make the first administrator on the site itself
  So that nobody else can take it

  The build makes the site with no account (FIRST_RUN=1); this feature makes its administrator, as the build's own
  administrator, with the same username and password. It runs once, before the rest of the suite.

  Scenario: The first administrator, after a refused repeat of the password
    Given I am not logged in
    Then I should see the first-run form
    When I make the first administrator "administrator" with the email "administrator@example.com" and the password "dD.123123ddd" repeated as "dD.123123ddx"
    Then the first-run form should refuse with "Passwords don't match"
    When I make the first administrator "administrator" with the email "administrator@example.com" and the password "dD.123123ddd"
    Then I should be logged in as "administrator"
    And I should not see the first-run form
