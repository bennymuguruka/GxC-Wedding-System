import { DynamoDBClient, ScanCommand } from "@aws-sdk/client-dynamodb";

export function requiredOption(args, name) {
  const value = args.get(name);
  if (!value) throw new Error(`Missing required option --${name}`);
  return value;
}

export function parseArgs(argv) {
  const args = new Map();
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const name = token.slice(2);
    args.set(name, token === "--apply" ? true : argv[++index]);
  }
  return args;
}

export async function scanAll(client, TableName) {
  const items = [];
  let ExclusiveStartKey;
  do {
    const result = await client.send(new ScanCommand({ TableName, ExclusiveStartKey }));
    items.push(...(result.Items ?? []));
    ExclusiveStartKey = result.LastEvaluatedKey;
  } while (ExclusiveStartKey);
  return items;
}

export function itemValue(item, key) {
  const value = item?.[key];
  if (value?.S !== undefined) return value.S;
  if (value?.N !== undefined) return Number(value.N);
  if (value?.BOOL !== undefined) return value.BOOL;
  return undefined;
}

export function guestId(invitationID, guestNumber) {
  return `${invitationID}#${guestNumber}`;
}

export function createClient() {
  return new DynamoDBClient({});
}
