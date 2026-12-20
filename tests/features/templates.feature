@templates
Feature: Mail templates
  As an editor of the newsletters
  I want templates that frame every campaign the same way
  So that the letters look like ours

  Background:
    Given I am a logged in user with the "editor" user

  Scenario: A campaign template made, previewed, made the default and deleted
    When I create the campaign template "Webship test Letter" with the HTML:
      """
      <html><body><h1>Webship letter</h1>{{ template "content" . }}<p>Made-up footer</p></body></html>
      """
    Then the admin should confirm "\"Webship test Letter\" created"
    And the list of templates should show "Webship test Letter"
    And the template "Webship test Letter" should be of the type "Campaign / HTML"
    When I preview the template "Webship test Letter"
    Then the mail preview should show "Webship letter"
    And the mail preview should show "Made-up footer"
    When I close the mail preview
    And I make the template "Webship test Letter" the default
    Then the template "Webship test Letter" should be the default
    And the template "Default campaign template" should not be the default
    When I make the template "Default campaign template" the default
    Then the template "Default campaign template" should be the default
    When I delete the template "Webship test Letter"
    Then the admin should confirm "\"Webship test Letter\" deleted"
    And the list of templates should not show "Webship test Letter"

  @js-off
  Scenario: A campaign template needs the place of the content
    When I create the campaign template "Webship test Broken" with the HTML:
      """
      <p>No place for the content</p>
      """
    Then the admin should refuse with "should appear exactly once in the template"
    When I close the form without saving
    Then the list of templates should not show "Webship test Broken"
