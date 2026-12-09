import { defineFunction, secret } from "@aws-amplify/backend";

export const sendReminder = defineFunction({
  name: "send-reminder",
  entry: "./handler.ts",
  resourceGroupName: "data",
  environment: { META_ACCESS_TOKEN: secret("meta_access_token") },
});
