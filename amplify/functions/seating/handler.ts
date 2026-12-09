import { DynamoDBClient, GetItemCommand, QueryCommand, TransactWriteItemsCommand } from "@aws-sdk/client-dynamodb";

const dynamodb = new DynamoDBClient({});

type Event = { info: { fieldName: string }; arguments: { guestID: string; seatingTableID?: string } };

export const handler = async (event: Event) => {
  const guestTable = process.env.GUEST_TABLE_NAME;
  const seatingTable = process.env.SEATING_TABLE_NAME;
  if (!guestTable || !seatingTable) throw new Error("Seating service is not configured");
  const { guestID, seatingTableID } = event.arguments;
  if (!guestID || (event.info.fieldName === "assignGuestToTable" && !seatingTableID)) throw new Error("Guest and table are required");

  const guestResult = await dynamodb.send(new GetItemCommand({ TableName: guestTable, Key: { id: { S: guestID } }, ConsistentRead: true }));
  const guest = guestResult.Item;
  if (!guest || guest.isActive?.BOOL !== true) throw new Error("Only active guests can be seated");
  if (event.info.fieldName === "removeGuestFromTable") {
    if (!guest.seatingTableID?.S) return true;
    await dynamodb.send(new TransactWriteItemsCommand({ TransactItems: [{ Update: { TableName: guestTable, Key: { id: { S: guestID } }, UpdateExpression: "REMOVE seatingTableID", ConditionExpression: "isActive = :active AND seatingTableID = :table", ExpressionAttributeValues: { ":active": { BOOL: true }, ":table": { S: guest.seatingTableID.S } } } }] }));
    return true;
  }

  const tableResult = await dynamodb.send(new GetItemCommand({ TableName: seatingTable, Key: { id: { S: seatingTableID! } }, ConsistentRead: true }));
  const table = tableResult.Item;
  const capacity = Number(table?.capacity?.N);
  if (!table || !Number.isInteger(capacity) || capacity < 1) throw new Error("Seating table not found");
  const occupants = await dynamodb.send(new QueryCommand({ TableName: guestTable, IndexName: "gsi-SeatingTable.seatingTableID", KeyConditionExpression: "seatingTableID = :table", ExpressionAttributeValues: { ":table": { S: seatingTableID! } }, Select: "COUNT", ConsistentRead: false }));
  const movingWithinTable = guest.seatingTableID?.S === seatingTableID;
  if (!movingWithinTable && (occupants.Count ?? 0) >= capacity) throw new Error(`${table.name?.S ?? "This table"} is at capacity`);
  const previousAssignment = guest.seatingTableID?.S;
  await dynamodb.send(new TransactWriteItemsCommand({ TransactItems: [{ Update: { TableName: guestTable, Key: { id: { S: guestID } }, UpdateExpression: "SET seatingTableID = :table, updatedAt = :now", ConditionExpression: `isActive = :active AND ${previousAssignment ? "seatingTableID = :oldTable" : "attribute_not_exists(seatingTableID)"}`, ExpressionAttributeValues: { ":table": { S: seatingTableID! }, ":active": { BOOL: true }, ":now": { S: new Date().toISOString() }, ...(previousAssignment ? { ":oldTable": { S: previousAssignment } } : {}) } } }] }));
  return true;
};
