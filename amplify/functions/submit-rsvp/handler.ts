import { DynamoDBClient, GetItemCommand, TransactWriteItemsCommand } from "@aws-sdk/client-dynamodb";
import type { Schema } from "../../data/resource";

const dynamodb = new DynamoDBClient({});
const guestId = (invitationID: string, guestNumber: number) => `${invitationID}#${guestNumber}`;

export const handler: Schema["submitRsvp"]["functionHandler"] = async (event) => {
    const { code, status, partySize, guestNames } = event.arguments;
    const invitationTable = process.env.INVITATION_TABLE_NAME;
    const guestTable = process.env.GUEST_TABLE_NAME;
    if (!invitationTable || !guestTable) throw new Error("RSVP service is not configured");
    if (typeof code !== "string" || !code.trim() || code !== code.trim() || Buffer.byteLength(code, "utf8") > 2048) throw new Error("A valid invitation code is required");
    if (status !== "ATTENDING" && status !== "DECLINED") throw new Error("Choose ATTENDING or DECLINED");
    if (!Number.isSafeInteger(partySize) || partySize < 0) throw new Error("Party size must be a non-negative whole number");
    if (status === "ATTENDING" && partySize === 0) throw new Error("Please include at least one attending guest");
    if (status === "DECLINED" && partySize !== 0) throw new Error("A declined RSVP must have zero guests");
    const expectedNames = status === "ATTENDING" ? partySize - 1 : 0;
    if (!Array.isArray(guestNames) || guestNames.length !== expectedNames || guestNames.some((name) => typeof name !== "string" || !name.trim())) throw new Error("Provide one non-empty name for each additional guest");
    const names = guestNames.map((name) => name.trim());

    let result;
    try {
        result = await dynamodb.send(new GetItemCommand({ TableName: invitationTable, Key: { id: { S: code } }, ConsistentRead: true, ProjectionExpression: "#id, #maximum, #status, #size, primaryGuestName", ExpressionAttributeNames: { "#id": "id", "#maximum": "maximumPartySize", "#status": "rsvpStatus", "#size": "confirmedPartySize" } }));
    } catch { throw new Error("Unable to save your RSVP. Please try again."); }
    const item = result.Item;
    const maximum = Number(item?.maximumPartySize?.N);
    if (!item || !Number.isInteger(maximum) || (status === "ATTENDING" && partySize > maximum)) throw new Error("Invitation not found or party size exceeds your seat allocation");

    const previousStatus = item.rsvpStatus?.S;
    const previousSize = item.confirmedPartySize?.N;
    const guestReads = await Promise.all(Array.from({ length: maximum }, (_, index) => dynamodb.send(new GetItemCommand({ TableName: guestTable, Key: { id: { S: guestId(code, index + 1) } }, ConsistentRead: true }))));
    const activeSize = status === "ATTENDING" ? partySize : 0;
    const now = new Date().toISOString();
    const previousConditions = [
        previousStatus ? "#status = :previousStatus" : "attribute_not_exists(#status)",
        previousSize ? "#size = :previousSize" : "attribute_not_exists(#size)",
    ];
    const transactItems: any[] = [{ Update: { TableName: invitationTable, Key: { id: { S: code } }, UpdateExpression: "SET #status = :status, #size = :size, #names = :names, #updatedAt = :updatedAt", ConditionExpression: `attribute_exists(#id) AND ${previousConditions.join(" AND ")}`, ExpressionAttributeNames: { "#id": "id", "#status": "rsvpStatus", "#size": "confirmedPartySize", "#names": "guestNames", "#updatedAt": "updatedAt" }, ExpressionAttributeValues: { ":status": { S: status }, ":size": { N: String(partySize) }, ":names": { L: names.map((name) => ({ S: name })) }, ":updatedAt": { S: now }, ...(previousStatus ? { ":previousStatus": { S: previousStatus } } : {}), ...(previousSize ? { ":previousSize": { N: previousSize } } : {}) } } }];

    for (let number = 1; number <= maximum; number += 1) {
        const existing = guestReads[number - 1].Item;
        const active = number <= activeSize;
        const name = number === 1 ? item.primaryGuestName?.S : (names[number - 2] ?? existing?.name?.S);
        if (!name) continue;
        const key = { id: { S: guestId(code, number) } };
        if (existing) {
            transactItems.push({ Update: { TableName: guestTable, Key: key, UpdateExpression: active ? "SET #name = :name, #active = :active, #updatedAt = :updatedAt" : "SET #name = :name, #active = :active, #updatedAt = :updatedAt REMOVE #seat", ExpressionAttributeNames: { "#name": "name", "#active": "isActive", "#updatedAt": "updatedAt", "#seat": "seatingTableID" }, ExpressionAttributeValues: { ":name": { S: name }, ":active": { BOOL: active }, ":updatedAt": { S: now } } } });
        } else {
            transactItems.push({ Put: { TableName: guestTable, Item: { ...key, invitationID: { S: code }, guestNumber: { N: String(number) }, name: { S: name }, isPrimary: { BOOL: number === 1 }, isActive: { BOOL: active } }, ConditionExpression: "attribute_not_exists(id)" } });
        }
    }
    try { await dynamodb.send(new TransactWriteItemsCommand({ TransactItems: transactItems })); }
    catch (error) { if (error instanceof Error && (error.name === "ConditionalCheckFailedException" || error.name === "TransactionCanceledException")) throw new Error("This RSVP changed while you were submitting it. Please reload and try again."); throw new Error("Unable to save your RSVP. Please try again."); }
    return { success: true, rsvpStatus: status, confirmedPartySize: partySize, guestNames: names };
};
