import { PutItemCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { writeFile } from "node:fs/promises";
import { parseArgs, requiredOption, scanAll, itemValue, guestId, createClient } from "./common.mjs";

const args = parseArgs(process.argv.slice(2));
const invitationTable = requiredOption(args, "invitation-table");
const guestTable = requiredOption(args, "guest-table");
const seatingTable = requiredOption(args, "seating-table");
const client = createClient();
const [invitations, existingGuests] = await Promise.all([scanAll(client, invitationTable), scanAll(client, guestTable)]);
const existingById = new Map(existingGuests.map((item) => [itemValue(item, "id"), item]));
const creates = [];
const updates = [];
const exceptions = [];
const manifest = [];

for (const invitation of invitations) {
  const id = itemValue(invitation, "id");
  const status = itemValue(invitation, "rsvpStatus") ?? "PENDING";
  const partySize = itemValue(invitation, "confirmedPartySize") ?? 0;
  const primaryName = itemValue(invitation, "primaryGuestName");
  const additionalNames = invitation.guestNames?.L?.map((entry) => entry.S).filter(Boolean) ?? [];
  if (!id || !primaryName) {
    exceptions.push({ invitationID: id ?? "unknown", reason: "missing invitation ID or primary guest name" });
    continue;
  }
  const activeCount = status === "ATTENDING" ? partySize : 0;
  if (status === "ATTENDING" && activeCount !== additionalNames.length + 1) {
    exceptions.push({ invitationID: id, reason: "confirmedPartySize does not match supplied guest names" });
    continue;
  }
  const names = [primaryName, ...additionalNames];
  const legacyTable = itemValue(invitation, "seatingTableId");
  const now = new Date().toISOString();
  for (let number = 1; number <= Math.max(names.length, activeCount, 1); number += 1) {
    const key = guestId(id, number);
    const existing = existingById.get(key);
    const active = status === "ATTENDING" && number <= activeCount;
    const name = names[number - 1] ?? itemValue(existing, "name") ?? `Guest ${number}`;
    const legacySeat = number === 1 && active && legacyTable && !itemValue(existing, "seatingTableID") ? legacyTable : undefined;
    if (!existing) {
      creates.push({ TableName: guestTable, Item: { id: { S: key }, invitationID: { S: id }, guestNumber: { N: String(number) }, name: { S: name }, isPrimary: { BOOL: number === 1 }, isActive: { BOOL: active }, createdAt: { S: now }, updatedAt: { S: now }, ...(legacySeat ? { seatingTableID: { S: legacySeat } } : {}) }, ConditionExpression: "attribute_not_exists(id)" });
      manifest.push({ action: "create", guestID: key, invitationID: id, ...(legacySeat ? { seatingTableID: legacySeat } : {}) });
    } else {
      const expression = active
        ? "SET #name = :name, #active = :active, createdAt = if_not_exists(createdAt, :now), updatedAt = :now"
        : "SET #name = :name, #active = :active, createdAt = if_not_exists(createdAt, :now), updatedAt = :now REMOVE seatingTableID";
      const values = { ":name": { S: name }, ":active": { BOOL: active }, ":now": { S: now } };
      if (legacySeat) { expression += ", seatingTableID = :legacySeat"; values[":legacySeat"] = { S: legacySeat }; }
      updates.push({ TableName: guestTable, Key: { id: { S: key } }, UpdateExpression: expression, ExpressionAttributeNames: { "#name": "name", "#active": "isActive" }, ExpressionAttributeValues: values });
      manifest.push({ action: "update", guestID: key, invitationID: id, active, ...(legacySeat ? { seatingTableID: legacySeat } : {}) });
    }
  }
}

const report = { dryRun: args.get("apply") !== true, generatedAt: new Date().toISOString(), invitationTable, guestTable, seatingTable, creates: creates.length, updates: updates.length, exceptions, manifest };
await writeFile(args.get("manifest") || "guest-migration-manifest.json", JSON.stringify(report, null, 2), "utf8");
if (args.get("apply") === true) {
  for (const operation of creates) await client.send(new PutItemCommand(operation));
  for (const operation of updates) await client.send(new UpdateItemCommand(operation));
}
console.log(JSON.stringify({ ...report, manifestFile: args.get("manifest") || "guest-migration-manifest.json" }, null, 2));
