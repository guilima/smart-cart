
import { randomUUID } from 'node:crypto';

import type { IIdGenerator } from '../../application/ports/IIdGenerator.js';

/**
 * Production implementation of IIdGenerator using Node.js crypto.
 */
export class CryptoIdGenerator implements IIdGenerator {
  public generate(): string {
    return randomUUID();
  }
}
