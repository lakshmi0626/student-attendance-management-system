# Authentication and Session Lifecycle

## Sign-in
Validate required fields on the server, use the configured password-hashing verifier, and return a generic authentication failure message that does not reveal whether an account exists. Apply appropriate controls to repeated failed attempts.

## Token handling
If the API uses bearer tokens, validate signature, issuer/audience where configured, and expiry. Keep signing secrets outside source control. Do not store tokens in logs or expose them in error messages.

## Client behavior
Handle expired or invalid sessions consistently. Clear locally held authentication state on logout and avoid retry loops that repeatedly send an expired token. Prefer secure, appropriately scoped cookie settings if the architecture uses cookies.

## Authorization
Authentication establishes identity; each protected endpoint must separately enforce role and record-level access rules.

## Secret rotation
Document how to rotate the signing secret, update all backend instances, and invalidate sessions as required. Plan rotation so a partial deployment does not cause inconsistent token validation.

## Test scenarios
- [ ] Missing, malformed, expired, and invalid tokens are rejected.
- [ ] Logout clears client authentication state.
- [ ] Expired sessions lead to a clear sign-in path.
- [ ] A valid token with an insufficient role is denied.
- [ ] A permitted role cannot access another user's records.
