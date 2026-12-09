import { defineBackend } from "@aws-amplify/backend";
import { FunctionUrlAuthType } from "aws-cdk-lib/aws-lambda";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { submitRsvp } from "./functions/submit-rsvp/resource";
import { lookupInvitation } from "./functions/lookup-invitation/resource";
import { sendInvitation } from "./functions/send-invitation/resource";
import { whatsappWebhook } from "./functions/whatsapp-webhook/resource";
import { seating } from "./functions/seating/resource";
import { sendReminder } from "./functions/send-reminder/resource";

const backend = defineBackend({
  auth,
  data,
  submitRsvp,
  lookupInvitation,
  sendInvitation,
  whatsappWebhook,
  seating,
  sendReminder,
});

// Meta authenticates callbacks using the verify token and signed request body.
const whatsappWebhookUrl = backend.whatsappWebhook.resources.lambda.addFunctionUrl({
  authType: FunctionUrlAuthType.NONE,
});

backend.addOutput({
  custom: {
    whatsappWebhookUrl: whatsappWebhookUrl.url,
  },
});

const invitationTable = backend.data.resources.tables["Invitation"];
const guestTable = backend.data.resources.tables["Guest"];
const seatingTable = backend.data.resources.tables["SeatingTable"];
const whatsappMessageTable = backend.data.resources.tables["WhatsAppMessage"];

backend.sendReminder.addEnvironment("INVITATION_TABLE_NAME", invitationTable.tableName);
backend.sendReminder.addEnvironment("WHATSAPP_MESSAGE_TABLE_NAME", whatsappMessageTable.tableName);
backend.sendReminder.addEnvironment("WHATSAPP_PHONE_NUMBER_ID", "1243412632195746");
backend.sendReminder.addEnvironment("WHATSAPP_TEMPLATE_NAME", "wedding_attendance_reminder");
backend.sendReminder.addEnvironment("WHATSAPP_TEMPLATE_LANGUAGE", "en");
invitationTable.grant(backend.sendReminder.resources.lambda, "dynamodb:Scan");
whatsappMessageTable.grant(backend.sendReminder.resources.lambda, "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:Query");

backend.seating.addEnvironment("GUEST_TABLE_NAME", guestTable.tableName);
backend.seating.addEnvironment("SEATING_TABLE_NAME", seatingTable.tableName);
guestTable.grant(backend.seating.resources.lambda, "dynamodb:GetItem", "dynamodb:Query", "dynamodb:TransactWriteItems");
seatingTable.grant(backend.seating.resources.lambda, "dynamodb:GetItem");

backend.sendInvitation.addEnvironment(
  "INVITATION_TABLE_NAME",
  invitationTable.tableName,
);

invitationTable.grant(
  backend.sendInvitation.resources.lambda,
  "dynamodb:GetItem",
  "dynamodb:UpdateItem",
);

backend.lookupInvitation.addEnvironment("INVITATION_TABLE_NAME", invitationTable.tableName);
invitationTable.grant(backend.lookupInvitation.resources.lambda, "dynamodb:GetItem");

backend.submitRsvp.addEnvironment(
  "INVITATION_TABLE_NAME",
  invitationTable.tableName,
);
backend.submitRsvp.addEnvironment("GUEST_TABLE_NAME", guestTable.tableName);

invitationTable.grant(
  backend.submitRsvp.resources.lambda,
  "dynamodb:GetItem",
  "dynamodb:TransactWriteItems",
);
guestTable.grant(
  backend.submitRsvp.resources.lambda,
  "dynamodb:GetItem",
  "dynamodb:TransactWriteItems",
);

backend.whatsappWebhook.addEnvironment("INVITATION_TABLE_NAME", invitationTable.tableName);
backend.whatsappWebhook.addEnvironment("WHATSAPP_MESSAGE_TABLE_NAME", whatsappMessageTable.tableName);
invitationTable.grant(backend.whatsappWebhook.resources.lambda, "dynamodb:UpdateItem");
whatsappMessageTable.grant(backend.whatsappWebhook.resources.lambda, "dynamodb:UpdateItem");
