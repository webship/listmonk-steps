@session
Feature: Logging in and what each role may see
  As a person who runs the newsletters
  I want to log in with my own account and see only what my role allows
  So that the settings and the accounts stay with the administrator

  Scenario: A wrong password is refused
    Given I am not logged in
    When I log in as "editor" with the password "not-the-right-one"
    Then the login should be refused with "Invalid login or password"
    And I should not be logged in

  Scenario: An editor logs in and out
    When I log in with the "editor" user
    Then I should be logged in as "editor"
    And the admin menu should offer "All campaigns"
    And the admin menu should offer "Import"
    And the admin menu should not offer "Settings"
    And the admin menu should not offer "User roles"
    When I log out through the account menu
    Then I should not be logged in

  @js-off
  Scenario: A viewer may read but not change the settings
    Given I am a logged in user with the "viewer" user
    Then the admin menu should offer "All lists"
    And the admin menu should not offer "Import"
    And the admin menu should not offer "Settings"
    When I go to the "Settings" page of the admin
    Then the admin should deny access with "permission denied: settings:get"

  Scenario: The administrator sees every part of the admin
    Given I am a logged in user with the "administrator" user
    When I go to the "All lists" page of the admin
    Then the admin page should be titled "Lists"
    And the admin menu should offer "Settings"
    And the admin menu should offer "User roles"
    And the admin menu should offer "Templates"
