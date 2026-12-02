Feature: Register Product in Catalog
  As a system administrator
  I want to register products with their brands and barcodes
  So that they can be correctly referenced at the time of purchase

  Scenario: Successfully register a product with a valid barcode
    When I request to register the product "Whole Milk 1L" from brand "Brand X" with EAN barcode "7891234567890"
    Then the product should be cataloged successfully
    And a unique product ID should be generated

  Scenario: Prevent registering a product without a name
    When I try to register a product without providing a name
    Then the system should reject the registration
    And display the message "Product name is required"
