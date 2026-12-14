
/**
 * Port for generating unique identifiers.
 *
 * Application depends on this abstraction rather than
 * a specific UUID generation library or runtime API.
 */
export interface IIdGenerator {
  generate(): string;
}
