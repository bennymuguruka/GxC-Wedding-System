import { parseArgs, requiredOption, scanAll, itemValue, createClient } from "./common.mjs";

const args = parseArgs(process.argv.slice(2));
const invitationTable = requiredOption(args, "invitation-table");
const guestTable = requiredOption(args, "guest-table");
const client = createClient();
const [invitations, guests] = await Promise.all([scanAll(client, invitationTable), scanAll(client, guestTable)]);
const activeByInvitation = new Map();
const errors = [];
for (const guest of guests) {
  const invitationID = itemValue(guest, "invitationID");
  if (itemValue(guest, "isActive") === true) activeByInvitation.set(invitationID, (activeByInvitation.get(invitationID) ?? 0) + 1);
  if (itemValue(guest, "isActive") === false && itemValue(guest, "seatingTableID")) errors.push({ guestID: itemValue(guest, "id"), reason: "inactive guest has seating" });
}
for (const invitation of invitations) {
  if (itemValue(invitation, "rsvpStatus") !== "ATTENDING") continue;
  const expected = itemValue(invitation, "confirmedPartySize") ?? 0;
  const actual = activeByInvitation.get(itemValue(invitation, "id")) ?? 0;
  if (expected !== actual) errors.push({ invitationID: itemValue(invitation, "id"), expected, actual });
}
console.log(JSON.stringify({ verifiedAt: new Date().toISOString(), errors, ok: errors.length === 0 }, null, 2));
if (errors.length) process.exitCode = 1;
