# Guest migration

These utilities are intentionally separate from the deployed Amplify backend.
They are designed for isolated, explicitly configured runs and are not invoked
by the application or deployment pipeline.

## Safety rules

- Run inspection and verification before any write operation.
- Use a dedicated development AWS profile and table names for development.
- Never provide production credentials to these scripts without an approved
  backup, a reviewed dry-run report, and an explicit release decision.
- `migrate-guests.mjs` defaults to dry-run mode and requires `--apply` for
  writes.
- Existing Guest records are never deleted or silently overwritten.

## Usage

```powershell
node scripts/migration/inspect-guests.mjs --invitation-table <table> --guest-table <table> --seating-table <table>
node scripts/migration/migrate-guests.mjs --invitation-table <table> --guest-table <table> --seating-table <table>
node scripts/migration/migrate-guests.mjs --invitation-table <table> --guest-table <table> --seating-table <table> --apply
node scripts/migration/verify-guests.mjs --invitation-table <table> --guest-table <table> --seating-table <table>
```

The migration writes a JSON manifest containing planned creates, updates,
legacy primary-guest seating migrations, and exceptions. Use `--manifest
<path>` to choose the output path. The scripts use the default AWS SDK
credential and region resolution. They do not perform backups, deployments,
or production discovery automatically.

## Explicit WhatsApp consent update

Only use this utility when documented consent exists for every invitation being
updated. It defaults to dry-run mode:

```powershell
node scripts/migration/set-whatsapp-opt-in.mjs --invitation-table <table>
node scripts/migration/set-whatsapp-opt-in.mjs --invitation-table <table> --apply
```
