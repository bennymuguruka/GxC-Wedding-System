import {defineFunction, secret} from "@aws-amplify/backend";

export const sendInvitation = defineFunction({
    name: "send-invitation",
    timeoutSeconds: 30,
    entry: "./handler.ts",
    resourceGroupName: "data",
    environment: {
        META_ACCESS_TOKEN: secret("meta_access_token"),
        WHATSAPP_PHONE_NUMBER_ID: "1243412632195746",
        WHATSAPP_TEMPLATE_NAME: "carol_guellor_wedding_invitation",
        WHATSAPP_TEMPLATE_LANGUAGE: "en"
    }
});