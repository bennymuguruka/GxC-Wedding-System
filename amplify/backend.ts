import { defineBackend } from "@aws-amplify/backend";
import { auth } from "./auth/resource";
import { data } from "./data/resource";
import { submitRsvp } from "./functions/submit-rsvp/resource";

const backend = defineBackend({
  auth,
  data,
  submitRsvp,
});

const invitationTable = backend.data.resources.tables["Invitation"];

backend.submitRsvp.addEnvironment(
  "INVITATION_TABLE_NAME",
  invitationTable.tableName,
);

invitationTable.grant(
  backend.submitRsvp.resources.lambda,
  "dynamodb:UpdateItem",
);