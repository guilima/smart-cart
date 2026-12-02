Feature: Register Merchant in Catalog
  As a system administrator
  I want to register merchants (markets/grocery stores) with their names and addresses
  So that they can be correctly referenced when a purchase is recorded

  Scenario: Successfully register a merchant
    When I request to register a merchant named "Supermarket X" located at "Main Street, 123"
    Then the merchant should be cataloged successfully
    And a unique merchant ID should be generated

  Scenario: Prevent registering a merchant without a name
    When I try to register a merchant without providing a name
    Then the system should reject the registration
    And display the message "Merchant name is required"
