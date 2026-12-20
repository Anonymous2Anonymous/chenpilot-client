# Contacts and authentication exploration

This note records the first, deliberately small client-side slice for issues #644,
#645, #650, and #651.

## Contacts

- Contact records may now carry optional `aliases`; search treats aliases as an
  additional lookup surface without changing the canonical address.
- Column preferences are versioned and storage-safe. Unknown values and malformed
  local storage fall back to the default name/address/token view.
- The preference helper is intentionally independent of a specific table component,
  so a later settings panel can reuse it without migrating stored values.

## Authentication

- `linkedAuthMethods` is optional for backwards compatibility with the existing
  `authProvider` field.
- The helper exposes only methods explicitly linked by the account and maps the
  legacy email provider to the password method.
- A fallback method can therefore be offered during re-authentication without
  guessing or exposing an unconfigured provider.

The API remains the source of truth for linking or unlinking methods; this client
slice only normalizes the data and provides safe presentation primitives.
