# An Administrator can reset a staff member's password

**Date:** 26 Nov 2026 · **With:** Acme Foods · **Channel:** not recorded

## Summary

Until now an Administrator could only **remove** a colleague's password, and the product
pages said a password "can be removed but never reset", because setting one for somebody
means Acme knows it. Acme has now asked for a reset anyway: an Administrator types a new
password twice, as in a traditional reset form. This entry records that, so the earlier
rule stops being quoted against it.

## Decisions

### D1 · An Administrator resets a password by typing it twice
- **Proposal:** §2.5 / §3.6 had admin-issued temporary passwords.
  `product/02-core-concepts.md` replaced that with "remove only".
- **Acme said:** asked for an Administrator to be able to reset a staff member's password by
  entering it twice ("enter password" and "confirm password").
- **Decision:** the person's page in Users offers **Reset password**. A dialog asks for
  **New password** and **Confirm password**. They must match and follow the existing rule
  of 10 to 200 characters. It works whether or not the person already had a password.
- **Status:** ✅ Agreed
- **Wiki to update:** `product/02-core-concepts.md`, `product/04-admin-panel.md`, the
  in-app help page `user-management.mdx` (all done)

### D2 · No forced change at the next sign-in
- **Decision:** the person can sign in with the new password straight away and is not
  asked to change it. They can change it in My account whenever they like.
- **Why:** Acme chose this. It means Acme knows that password until its owner changes it.
- **Status:** ✅ Agreed

### D3 · Administrators only, and never your own
- **Decision:** the same gate as removing a password: the Administrator role **and** the
  Manage Users switch. A Sales or Operations user with Manage Users cannot reset one. Your
  own password is changed from My account, not from Users.
- **Status:** ✅ Agreed

### D4 · Remove password stays
- **Decision:** **Remove password** is kept beside **Reset password**. It still means "this
  person signs in with an emailed code from now on".
- **Status:** ✅ Agreed

### D5 · A reset signs the person out and emails them
- **Decision:** every one of the person's sessions ends, as with a removal, and they get
  an email ("The password on your airlock account was reset") naming the Administrator
  who did it.
- **Why:** a password is usually reset because it was forgotten or may have leaked. The
  email is also the only record of the reset (see Open questions).
- **Status:** ❓ Assumed, following how removal already works. Nobody has asked otherwise.

### D6 · An Administrator may reset another Administrator's password
- **Decision:** nothing checks the role of the person being reset, as with removal.
- **Status:** ❓ Assumed. Confirm with Acme.

## Open questions
- Should resets be recorded anywhere besides the email? Staff-account changes have no
  audit trail ([the audit layer entry](2026-11-11-audit-layer.md), D3).

## Next steps
- None beyond confirming D5 and D6 with Acme.
