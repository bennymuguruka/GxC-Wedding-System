import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { submitRsvp } from "./functions/submit-rsvp/resource";
import { lookupInvitation } from "./functions/lookup-invitation/resource";

const backend = defineBackend({
  auth,
  data,
  submitRsvp,
  lookupInvitation,
});

const invitationTable = backend.data.resources.tables["Invitation"];

backend.lookupInvitation.addEnvironment("INVITATION_TABLE_NAME", invitationTable.tableName);
invitationTable.grant(backend.lookupInvitation.resources.lambda, "dynamodb:GetItem");

backend.submitRsvp.addEnvironment(
  "INVITATION_TABLE_NAME",
  invitationTable.tableName,
);

invitationTable.grant(
  backend.submitRsvp.resources.lambda,
  "dynamodb:UpdateItem",
);
