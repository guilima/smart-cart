Feature: Register Merchant in Catalog
  As a system
  I want to register merchants with their required identity data
  So that each commercial branch can be uniquely identified

  Scenario: Successfully register a merchant
    When I request to register a merchant with name "Supermarket X"
    And I provide the complete CNPJ "12345678000195"
    And I provide the available address information
    Then the merchant should be cataloged successfully
    And a unique merchant ID should be generated
    And the complete CNPJ should identify the merchant branch

  Scenario: Prevent registering a merchant without a name
    When I request to register a merchant without a name
    And I provide the complete CNPJ "12345678000195"
    Then the system should reject the registration
    And display the message "Merchant name is required"

  Scenario: Prevent registering a merchant without a complete CNPJ
    When I request to register a merchant with name "Supermarket X"
    And I do not provide a complete CNPJ
    Then the system should reject the registration
    And display the message "A complete CNPJ is required"