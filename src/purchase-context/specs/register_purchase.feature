
Feature: Register Grocery Purchase
  As a conscious buyer
  I want to record the history of my purchases with their prices and quantities
  So that the system can maintain reliable historical data for price comparison

  Background:
    Given the merchant ID "merchant-apple-123" is provided
    And the purchase has a valid transaction date

  Scenario: Successfully register a purchase
    When I register a purchase at merchant "merchant-apple-123" with today's date
    And I add an item described as "Milk" with quantity 3 UNIT, unit price 4.50 BRL and total price 13.50 BRL
    And the purchase receipt total is 13.50 BRL
    Then the purchase should be successfully registered
    And the purchase total amount should be 13.50 BRL
    And the purchase status should be "Registered"

  Scenario: Reject a purchase item with an invalid unit price
    When I register a purchase at merchant "merchant-apple-123"
    And I add an item described as "Milk" with quantity 1 UNIT, unit price 0.00 BRL and total price 0.00 BRL
    And the purchase receipt total is 0.00 BRL
    Then the purchase registration should be rejected
    And the error should indicate that the purchase total amount must be required
