/**
 * Conventional Commits, enforced by .githooks/commit-msg.
 *
 * The defaults of config-conventional already cover the lower-case type, the
 * non-empty subject, the absence of a trailing full stop and the 100-character
 * limits — and the whole history predating this file passes them, so nothing
 * here imposes a rule the project was not already following.
 */
module.exports = {
  extends: ['@commitlint/config-conventional'],
  rules: {
    // The project's convention is `type(domain or module): message` — the
    // scope is not optional. Its value is deliberately unrestricted: a fixed
    // list would have to be edited for every new module, and this repository
    // is meant to be the starting point of other projects with other scopes.
    'scope-empty': [2, 'never'],
  },
};
