# Registration experience (Batch 29A)

A player reported that registration appeared to fail because the form returned to sign-in mode without a prominent next step. The existing email confirmation and callback remain unchanged; registration now displays a dedicated check-email view inside the sign-in route whenever confirmation is needed.

The screen gives the submitted address, inbox and spam instructions, a same-browser recommendation for the existing code-exchange flow, and actions to request another verification email, sign in, or correct the address. Resend opens the existing form with the email prefilled rather than sending a request automatically. A real returned session still continues to the profile. Existing-account responses use the same neutral wording as pending registrations, avoiding a new UI-level account existence disclosure. Other errors remain errors. No verification bypass or change to Supabase configuration, roles, callback, storage, or password recovery is introduced. The address remains only in component state; refreshing returns to the ordinary sign-in form.

## Manual acceptance (local Supabase)

- Register a fresh fictional account: check-email view appears, with the correct address and no password fields.
- Confirm from the local test mailbox in the same browser: existing callback takes the player to the profile.
- Request another verification email: existing resend form opens with the entered address; no automatic request occurs.
- Check duplicate registration: no account-existence disclosure in the confirmation screen.
- Use a different email and back-to-sign-in actions; test ordinary sign-in and password recovery.
- Verify invalid credentials, password validation and rate-limit errors still show errors.
- Test keyboard focus, narrow viewport, long email wrapping and refresh behaviour.
- Confirm Practice, Ranked, coaching and EmergEx routes are unaffected.

The view is not evidence that email delivery has succeeded. The provider's confirmation, rate limits and existing browser-bound session exchange continue to apply.
