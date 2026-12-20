@users
Feature: Users and roles
  As the administrator
  I want each account to have a role that allows only what it needs
  So that nobody changes what is not theirs

  Background:
    Given I am a logged in user with the "administrator" user

  Scenario: The accounts of the site and their roles
    When I go to the "Users" page of the admin
    Then the list of users should show "administrator" with the role "Super Admin"
    And the list of users should show "editor" with the role "Webship editor"
    And the list of users should show "viewer" with the role "Webship viewer"
    And the user role "Webship editor" should allow "campaigns:send"
    And the user role "Webship editor" should not allow "settings:manage"
    And the user role "Webship viewer" should not allow "subscribers:manage"

  Scenario: A user role made and deleted
    When I create the user role "Webship test Reader" allowing "lists:get_all, subscribers:get, campaigns:get"
    Then the admin should confirm "\"Webship test Reader\" created"
    And the list of user roles should show "Webship test Reader"
    And the user role "Webship test Reader" should allow "campaigns:get"
    And the user role "Webship test Reader" should not allow "campaigns:send"
    When I delete the user role "Webship test Reader"
    Then the admin should confirm "\"Webship test Reader\" deleted"
    And the list of user roles should not show "Webship test Reader"
