# Platform billing operations

Propvia now has a protected platform-admin path for reviewing owner billing
requests and verifying manual payments. This is separate from an agency owner
role: an owner can request billing, but cannot activate a paid subscription,
change another agency's state, or write payment records.

## Provisioning a platform administrator

Use the Supabase SQL editor or another controlled service-role operation after
independently verifying the Auth user ID. Never grant this role from an email
address, local storage, editable user metadata or an agency role.

For the first administrator, the project owner performs the bootstrap:

```sql
insert into public.platform_admins (user_id, granted_by)
values ('<verified-admin-auth-user-uuid>', '<verified-admin-auth-user-uuid>');
```

After bootstrap, an existing administrator can approve future grants through a
controlled backend process. Revoke an administrator with:

```sql
update public.platform_admins
set revoked_at = now()
where user_id = '<admin-auth-user-uuid>' and revoked_at is null;
```

The table has no client read/write grants. The application checks membership
through the security-definer `private.is_platform_admin()` helper.

## Manual payment workflow

An agency may have only one `PENDING` billing request. A second activation,
renewal, plan-change or cancellation submission returns the existing pending
request instead of creating another row. Completed and rejected requests remain
in the history for audit purposes.

1. An authorised agency owner submits an activation, renewal or plan-change
   request from the owner billing screen.
2. A platform administrator opens `/admin/billing`. The table lists pending
   requests from every agency; select a request to open
   `/admin/billing/<request-id>` for its detail and actions. Non-admin
   authenticated users receive an access-denied response.
3. Independently confirm the payment in the business account. Enter the exact
   plan amount in paise, canonical receipt/reference, received timestamp and a
   short reason or note.
4. `admin_verify_manual_payment` locks the request and subscription, checks the
   effective plan price, rejects duplicate normalized references, creates the
   verified payment, extends the period, enables paid access and appends an
   audit event. Repeating a completed request cannot activate it twice.
5. Use rejection for an unmatched receipt. Use the subscription-state action
   for a documented cancellation, suspension or reactivation. Every state
   change requires a reason and actor.

The authenticated admin RPCs are:

- `admin_list_billing_requests`
- `admin_verify_manual_payment`
- `admin_reject_billing_request`
- `admin_set_subscription_state`

They deny non-admin callers with `42501`. Payment and platform-admin tables are
RLS-enabled with no client table grants. Never expose service keys in the
browser or use this path to send external messages.

## Required verification before paid onboarding

Run this in an isolated staging project with fictional agencies:

- verify activation, renewal and plan-change requests;
- submit the same reference concurrently and confirm one payment only;
- call every admin RPC with a normal agency JWT and confirm `42501`;
- confirm Agency A cannot read or mutate Agency B's subscription, requests or
  payment rows;
- test cancellation-at-period-end, suspension and reactivation, including
  grace/read/export-only boundaries;
- verify the audit event contains the authenticated administrator and reason;
- revoke the admin and confirm `/admin/billing` is denied.

The workflow is implemented, but live administrator provisioning and this
evidence still need to be completed before accepting paid customers.
