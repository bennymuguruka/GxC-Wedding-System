import { DynamoDBClient, PutItemCommand, ScanCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";
import { randomUUID } from "node:crypto";

const dynamodb = new DynamoDBClient({});
const normalisePhone = (value: string) => {
  const phone = value.replace(/[\s()+-]/g, "").replace(/^00/, "");
  return /^0\d{9}$/.test(phone) ? `27${phone.slice(1)}` : phone;
};

export const handler = async () => {
  const invitationTable = process.env.INVITATION_TABLE_NAME;
  const messageTable = process.env.WHATSAPP_MESSAGE_TABLE_NAME;
  const token = process.env.META_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  if (!invitationTable || !messageTable || !token || !phoneNumberId || !templateName || !language) throw new Error("Reminder service is not configured");
  const batchID = randomUUID();
  const scan = await dynamodb.send(new ScanCommand({ TableName: invitationTable, ProjectionExpression: "#id, primaryGuestName, phoneNumber, confirmedPartySize, rsvpStatus, whatsappOptIn", ExpressionAttributeNames: { "#id": "id" } }));
  const eligible = (scan.Items ?? []).filter((item): item is typeof item & { id: { S: string }; phoneNumber: { S: string } } => Boolean(item.id?.S && item.phoneNumber?.S) && item.rsvpStatus?.S === "ATTENDING" && Number(item.confirmedPartySize?.N) > 0 && item.whatsappOptIn?.BOOL === true && /^[1-9]\d{7,14}$/.test(normalisePhone(item.phoneNumber?.S ?? "")));
  for (const invitation of eligible) {
    const invitationID = invitation.id.S;
    const phone = normalisePhone(invitation.phoneNumber.S);
    const messageID = `${batchID}#${invitationID}`;
    await dynamodb.send(new PutItemCommand({ TableName: messageTable, Item: { id: { S: messageID }, invitationID: { S: invitationID }, phoneNumber: { S: phone }, messageType: { S: "ATTENDANCE_REMINDER" }, batchID: { S: batchID }, status: { S: "sending" } }, ConditionExpression: "attribute_not_exists(id)" }));
    try {
      const response = await fetch(`https://graph.facebook.com/v26.0/${phoneNumberId}/messages`, { method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(15000), body: JSON.stringify({ messaging_product: "whatsapp", biz_opaque_callback_data: JSON.stringify({ messageID, batchID }), to: phone, type: "template", template: { name: templateName, language: { code: language }, components: [{ type: "body", parameters: [{ type: "text", text: invitation.primaryGuestName?.S ?? "Guest" }, { type: "text", text: String(invitation.confirmedPartySize?.N ?? "0") }] }] } }) });
      const payload = await response.json();
      if (!response.ok || !payload.messages?.[0]?.id) throw new Error(`Meta rejected reminder (${payload.error?.code ?? "unknown"})`);
      await dynamodb.send(new UpdateItemCommand({ TableName: messageTable, Key: { id: { S: messageID } }, UpdateExpression: "SET #status = :status, metaMessageID = :meta, sentAt = :sent", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: "accepted" }, ":meta": { S: payload.messages[0].id }, ":sent": { S: new Date().toISOString() } } }));
    } catch (error) {
      await dynamodb.send(new UpdateItemCommand({ TableName: messageTable, Key: { id: { S: messageID } }, UpdateExpression: "SET #status = :status, failureReason = :reason, failedAt = :failed", ExpressionAttributeNames: { "#status": "status" }, ExpressionAttributeValues: { ":status": { S: "failed" }, ":reason": { S: error instanceof Error ? error.message.slice(0, 500) : "Unknown error" }, ":failed": { S: new Date().toISOString() } } }));
    }
  }
  return batchID;
};
