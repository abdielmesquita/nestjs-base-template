// CAMADA: domain (shared kernel) — ZERO imports de framework.

import { Entity } from './entity.base';

interface UserProps {
  name: string;
}

class User extends Entity<UserProps> {
  static create(id: string, name: string): User {
    return new User(id, { name });
  }
}

/** Same shape, different class — identity must not cross type boundaries. */
class Account extends Entity<UserProps> {
  static create(id: string, name: string): Account {
    return new Account(id, { name });
  }
}

describe('Entity', () => {
  it('exposes the id it was built with', () => {
    expect(User.create('u-1', 'Ada').id).toBe('u-1');
  });

  it('is equal to another instance with the same id', () => {
    expect(User.create('u-1', 'Ada').equals(User.create('u-1', 'Ada'))).toBe(
      true,
    );
  });

  it('compares by id alone, ignoring the rest of the state', () => {
    // The whole point of an entity: it stays itself as its state changes.
    expect(User.create('u-1', 'Ada').equals(User.create('u-1', 'Grace'))).toBe(
      true,
    );
  });

  it('is not equal to a different id', () => {
    expect(User.create('u-1', 'Ada').equals(User.create('u-2', 'Ada'))).toBe(
      false,
    );
  });

  it('is not equal to another class carrying the same id', () => {
    const user = User.create('same-id', 'Ada');
    const account = Account.create('same-id', 'Ada');

    expect(user.equals(account)).toBe(false);
  });

  it.each([[null], [undefined]])('is not equal to %p', (other) => {
    expect(User.create('u-1', 'Ada').equals(other)).toBe(false);
  });

  it('is not equal to a missing argument', () => {
    expect(User.create('u-1', 'Ada').equals()).toBe(false);
  });
});
