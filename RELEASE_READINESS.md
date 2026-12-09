# PlusOne release readiness

## Current status

The Guest model, transactional RSVP synchronization, guarded seating mutations,
Guest-based admin seating view, WhatsApp reminder backend, webhook persistence,
and reminder controls are implemented in the working tree.

No production deployment, data migration, backup, or WhatsApp send has been
performed.

## Required deployment order

1. Review the schema and generated DynamoDB table/index names in an isolated
   Amplify sandbox.
2. Configure the Meta secrets and approved reminder template in the isolated
   environment.
3. Run migration inspection and backup procedures.
4. Run `migrate-guests.mjs` in dry-run mode and review exceptions.
5. Apply the migration only after the report is approved.
6. Verify active Guest counts against confirmed party sizes.
7. Test RSVP, seating, webhook callbacks, and reminders using test records.
8. Deploy to production only after the isolated verification succeeds.

## Required environment configuration

- `META_ACCESS_TOKEN` — Amplify secret; never commit or log it.
- `META_APP_SECRET` — existing webhook secret.
- `META_WEBHOOK_VERIFY_TOKEN` — existing webhook verification secret.
- `WHATSAPP_PHONE_NUMBER_ID` — Meta phone number identifier.
- `WHATSAPP_TEMPLATE_NAME` — approved reminder template.
- `WHATSAPP_TEMPLATE_LANGUAGE` — approved template language code.
- `INVITATION_TABLE_NAME`, `GUEST_TABLE_NAME`, and
  `WHATSAPP_MESSAGE_TABLE_NAME` — supplied by Amplify backend wiring.

## Open release blockers

- Production Invitation, Guest, and SeatingTable counts are not yet inspected.
- Production DynamoDB backups and rollback evidence are not yet recorded.
- The migration utility now reconciles existing records and emits a manifest,
  but it still requires a reviewed dry run and verified backup before use.
- Seating table create/edit/delete operations still use direct Amplify model
  mutations and need server-side capacity/delete guards.
- Reminder delivery status needs an isolated Meta webhook test.
- No automated integration-test harness exists in the repository.
- The untracked `showcase/` directory has not been assessed and must not be
  included in a production commit without review.

## Release gate

Do not deploy, run a production migration, or trigger the reminder mutation
until every blocker above has an owner and an approved verification result.
