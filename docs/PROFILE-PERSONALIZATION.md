# Profile personalization (Batch 29G)

The private player dashboard includes a customizable card with preset avatars, banners, accent colours, cosmetic titles and a selectable progression statistic or earned level milestone. All players at level 1 can choose several presets; further choices unlock at levels 3, 5 and 10. The existing dashboard statistics, XP economy, competitive rating, username and leaderboard visibility remain unchanged.

The preview is local until Save appearance is pressed. Cancel discards the draft. Reset preview selects the default choices; saving is required to persist them. Guests can sign in to customize. The owner-only endpoint verifies the authenticated account, reads XP through existing owner-scoped RLS, and validates all five choice IDs against a fixed catalog and the current level. The request account ID is only an equality guard, never an authorization source. Reads normalize missing, tampered or locked choices. Saves update only the namespaced `profile_appearance_v1` user metadata field. User metadata is editable and cosmetic only, never an entitlement or authorization source. No custom text, image upload, public profile or new database migration is added.

## Local acceptance

- Sign in, customize each choice, verify the preview, cancel and confirm saved values are unchanged. Save, reload and sign back in to confirm account persistence.
- Verify level-one choices and disabled locked choices; test level boundaries using a test account with existing earned XP. Invalid or locked IDs submitted to the endpoint must fail without changing saved appearance.
- Switch accounts or sign out with a draft open. Confirm no previous appearance is displayed or written to the other account. Simulate failed requests and retry. Check mobile and keyboard access.
- Verify default reset requires save, earned milestones reflect existing account XP, and all prior dashboard statistics, privacy, coaching and gameplay remain unchanged.
