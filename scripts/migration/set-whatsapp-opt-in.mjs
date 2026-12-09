import { ScanCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { parseArgs, requiredOption, scanAll, itemValue, createClient } from "./common.mjs";

const args = parseArgs(process.argv.slice(2));
const invitationTable = requiredOption(args, "invitation-table");
const client = createClient();
const invitations = await scanAll(client, invitationTable);
const records = invitations.map((item) => ({ id: itemValue(item, "id"), current: itemValue(item, "whatsappOptIn") })).filter((record) => record.id);
const report = { dryRun: args.get("apply") !== true, generatedAt: new Date().toISOString(), invitationTable, total: records.length, alreadyOptedIn: records.filter((record) => record.current === true).length, toUpdate: records.filter((record) => record.current !== true).length, records };

if (args.get("apply") === true) {
  for (const record of records) {
    await client.send(new UpdateItemCommand({ TableName: invitationTable, Key: { id: { S: record.id } }, UpdateExpression: "SET whatsappOptIn = :enabled, updatedAt = :now", ExpressionAttributeValues: { ":enabled": { BOOL: true }, ":now": { S: new Date().toISOString() } }, ConditionExpression: "attribute_exists(id)" }));
  }
}
console.log(JSON.stringify(report, null, 2));
