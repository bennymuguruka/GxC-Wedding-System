import { parseArgs, requiredOption, scanAll, itemValue, createClient } from "./common.mjs";

const args = parseArgs(process.argv.slice(2));
const invitationTable = requiredOption(args, "invitation-table");
const guestTable = requiredOption(args, "guest-table");
const seatingTable = requiredOption(args, "seating-table");
const client = createClient();

const [invitations, guests, tables] = await Promise.all([
  scanAll(client, invitationTable),
  scanAll(client, guestTable),
  scanAll(client, seatingTable),
]);

const report = {
  generatedAt: new Date().toISOString(),
  counts: { invitations: invitations.length, guests: guests.length, seatingTables: tables.length },
  invitations: { pending: 0, attending: 0, declined: 0, inconsistentPartySizes: [] },
  guestIssues: { duplicateIds: [], invalidInvitationReferences: [], inactiveWithSeating: [] },
};

const invitationById = new Map();
for (const item of invitations) {
  const id = itemValue(item, "id");
  const status = itemValue(item, "rsvpStatus") ?? "PENDING";
  const size = itemValue(item, "confirmedPartySize") ?? 0;
  if (id) invitationById.set(id, item);
  if (status === "ATTENDING") report.invitations.attending += 1;
  else if (status === "DECLINED") report.invitations.declined += 1;
  else report.invitations.pending += 1;
  if (status === "ATTENDING" && (!Number.isInteger(size) || size < 1)) {
    report.invitations.inconsistentPartySizes.push(id);
  }
}

const seen = new Set();
for (const item of guests) {
  const id = itemValue(item, "id");
  const invitationID = itemValue(item, "invitationID");
  if (id && seen.has(id)) report.guestIssues.duplicateIds.push(id);
  if (id) seen.add(id);
  if (invitationID && !invitationById.has(invitationID)) {
    report.guestIssues.invalidInvitationReferences.push(id ?? invitationID);
  }
  if (itemValue(item, "isActive") === false && itemValue(item, "seatingTableID")) {
    report.guestIssues.inactiveWithSeating.push(id ?? "unknown");
  }
}

console.log(JSON.stringify(report, null, 2));
