
import type { IIdGenerator } from '../../application/ports/IIdGenerator.js';

/**
 * Deterministic ID generator for tests.
 *
 * Generates predictable UUID-shaped identifiers without
 * relying on random values.
 */
export class FakeIdGenerator implements IIdGenerator {
  private counter = 0;

  public generate(): string {
    this.counter += 1;

    return `00000000-0000-4000-8000-${String(this.counter).padStart(12, '0')}`;
  }
}
