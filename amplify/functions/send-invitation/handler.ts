import { DynamoDBClient, GetItemCommand, UpdateItemCommand } from "@aws-sdk/client-dynamodb";

import { randomUUID } from "node:crypto";

const dynamodb = new DynamoDBClient({});

export const handler = async (
    event: { arguments: { code: string } },
) => {
    const { code } = event.arguments;

    if (!code || code !== code.trim() || Buffer.byteLength(code, "utf8") > 2048) {
        throw new Error("A valid invitation code is required");
    }

    const tableName = process.env.INVITATION_TABLE_NAME;
    const token = process.env.META_ACCESS_TOKEN;
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
    const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE;

    if (!tableName || !token || !phoneNumberId || !templateName || !language) {
        throw new Error("WhatsApp sending is not configured");
    }

    const result = await dynamodb.send(new GetItemCommand({
        TableName: tableName,
        Key: { id: { S: code } },
        ConsistentRead: true,
        ProjectionExpression: "primaryGuestName, phoneNumber"
    }));

    const name = result.Item?.primaryGuestName?.S;
    const storedPhone = result.Item?.phoneNumber?.S;

    if (!name || !storedPhone) {
        throw new Error("Invitation or guest phone number missing");
    }

    let recipient = storedPhone.replace(/[\s()+-]/g, "");
    if (recipient.startsWith("00")) {
        recipient = recipient.slice(2);
    }
   if (/^0\d{9}$/.test(recipient)) {
    recipient = "27" + recipient.slice(1);
}

if (!/^[1-9]\d{7,14}$/.test(recipient)) {
    throw new Error("Use a valid phone number with its country code");
}

    // Claim the send before contacting Meta. An uncertain response must not cause
    // a second invitation to be sent automatically.
    const attemptId = randomUUID();
    await dynamodb.send(new UpdateItemCommand({
        TableName: tableName,
        Key: { id: { S: code } },
        UpdateExpression: "SET whatsappSendAttemptId = :attempt, whatsappDeliveryStatus = :sending, whatsappStatusRank = :rank, updatedAt = :now REMOVE whatsappMessageId",
        ConditionExpression: "attribute_exists(id) AND (attribute_not_exists(whatsappSendAttemptId) OR whatsappDeliveryStatus = :failed)",
        ExpressionAttributeValues: {
            ":attempt": { S: attemptId }, ":sending": { S: "sending" },
            ":rank": { N: "0" }, ":now": { S: new Date().toISOString() },
            ":failed": { S: "failed" },
        },
    }));

    const updateAttempt = async (status: string, messageId?: string) => {
        try {
            await dynamodb.send(new UpdateItemCommand({
                TableName: tableName, Key: { id: { S: code } },
                UpdateExpression: "SET whatsappDeliveryStatus = :status, updatedAt = :now" +
                    (messageId ? ", whatsappMessageId = :message, invitationSentAt = :now" : ""),
                ConditionExpression: "attribute_exists(id) AND whatsappSendAttemptId = :attempt AND whatsappStatusRank = :rank",
                ExpressionAttributeValues: {
                    ":status": { S: status }, ":now": { S: new Date().toISOString() },
                    ":attempt": { S: attemptId }, ":rank": { N: "0" },
                    ...(messageId ? { ":message": { S: messageId } } : {}),
                },
            }));
        } catch (error) {
            // A webhook may already have persisted a more advanced status.
            if (!(error instanceof Error && error.name === "ConditionalCheckFailedException")) throw error;
        }
    };

    let response: Response;
    try {
        response = await fetch(
            `https://graph.facebook.com/v26.0/${phoneNumberId}/messages`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "Content-Type": "application/json"
                },
                signal: AbortSignal.timeout(15000),
                body: JSON.stringify({
                    messaging_product: "whatsapp",
                    biz_opaque_callback_data: JSON.stringify({ code, attemptId }),
                    to: recipient,
                    type: "template",
                    template: {
                        name: templateName,
                        language: { code: language },
                        components: [
                            {
                                type: "header",
                                parameters: [
                                    {
                                        type: "image",
                                        image: {
                                            link: "https://www.carolxguellor.dpdns.org/whatsapp-invitation.png",
                                        },
                                    },
                                ],
                            },
                            {
                                type: "body",
                                parameters: [{ type: "text", text: name }],
                            },
                            {
                                type: "button",
                                sub_type: "url",
                                index: "0",
                                parameters: [
                                    { type: "text", text: encodeURIComponent(code) },
                                ],
                            },
                        ],
                    },
                }),
            },
        );

    } catch {
        await updateAttempt("unknown");
        throw new Error("WhatsApp send outcome is unknown. Check delivery status before trying again.");
    }

    let payload: { messages?: { id: string }[]; error?: { code?: number } };
    try {
        payload = await response.json();
    } catch {
        await updateAttempt("unknown");
        throw new Error("WhatsApp send outcome is unknown. Check delivery status before trying again.");
    }

    if (!response.ok || !payload.messages?.[0]?.id) {
        await updateAttempt(response.status >= 400 && response.status < 500 ? "failed" : "unknown");
        const errorCode = payload.error?.code ?? "unknown";
        throw new Error(`WhatsApp rejected the invitation (${errorCode})`);
    }

    await updateAttempt("accepted", payload.messages[0].id);
    return payload.messages[0].id;
};
