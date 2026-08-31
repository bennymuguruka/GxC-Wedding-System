import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { lookupInvitation } from "../functions/lookup-invitation/resource";

const schema = a
  .schema({
    Invitation: a
      .model({
        primaryGuestName: a.string().required(),
        phoneNumber: a.string().required(),
        maximumPartySize: a.integer().required(),

        confirmedPartySize: a.integer(),
        guestNames: a.string().array(),
        rsvpStatus: a.enum(["PENDING", "ATTENDING", "DECLINED"]),

        invitationSentAt: a.datetime(),
        reminderSentAt: a.datetime(),
      })
      .authorization((allow) => [allow.group("ADMINS")]),

    InvitationLookupResult: a.customType({
      primaryGuestName: a.string().required(),
      maximumPartySize: a.integer().required(),
      confirmedPartySize: a.integer(),
      guestNames: a.string().array(),
      rsvpStatus: a.string().required(),
    }),

    lookupInvitation: a
      .query()
      .arguments({
        code: a.id().required(),
      })
      .returns(a.ref("InvitationLookupResult"))
      .authorization((allow) => [allow.guest()])
      .handler(a.handler.function(lookupInvitation)),
  })
  .authorization((allow) => [
    allow.resource(lookupInvitation).to(["query"]),
  ]);

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});