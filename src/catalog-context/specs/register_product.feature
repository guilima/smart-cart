Feature: Register Product in Catalog
  As a system administrator
  I want to register products using their available identification data
  So that they can be correctly referenced at the time of purchase

  Scenario: Successfully register a product with available identification data
    When I request to register the product "Whole Milk 1L" from brand "Brand X"
    Then the product should be cataloged successfully
    And a unique product ID should be generated

  Scenario: Successfully register a product without a barcode
    When I request to register the product "Whole Milk 1L" without a barcode
    And I provide its available identification data
    Then the product should be cataloged successfully
    And a unique product ID should be generated

  Scenario: Prevent registering a product without a name
    When I try to register a product without providing a name
    Then the system should reject the registration
    And display the message "Product name is required"
