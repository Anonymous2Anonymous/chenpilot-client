# Contact activity and cleanup exploration

This note records the first client-side slice for issues #642, #643, #646, and
#647. The helpers are pure so the eventual API integration can add loading and
authorization without coupling the UI to a particular transport response.

- Recent activity is matched against a normalized contact address, sorted newest
  first, and capped before rendering.
- Merge previews keep the chosen primary id and address while combining aliases,
  notes, memo defaults, favorite state, and the newest `lastUsed` timestamp.
- Selected-contact export filters by explicit ids before generating a vCard; no
  unselected contacts are included in the download payload.
- Destructive cleanup previews return the exact selected ids and names with only
  masked addresses, so the confirmation dialog is informative without exposing
  full account addresses.

The API remains responsible for authorization and persistence. These helpers are
safe to use for a preview or retry because they do not mutate the contact list.
