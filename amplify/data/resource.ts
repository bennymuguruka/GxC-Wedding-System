import { a, defineData, type ClientSchema } from "@aws-amplify/backend";

const schema = a.schema({
  Invitation: a
    .model({
      primaryGuestName: a.string().required(),
      phoneNumber: a.string().required(),
      maximumPartySize: a.integer().required(),

      attending: a.boolean(),
      confirmedPartySize: a.integer(),
      guestNames: a.string().array(),
      rsvpStatus: a.enum(["PENDING", "ATTENDING", "DECLINED"]),

      invitationSentAt: a.datetime(),
      reminderSentAt: a.datetime(),
    })
    .authorization((allow) => [allow.group("ADMINS")]),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});