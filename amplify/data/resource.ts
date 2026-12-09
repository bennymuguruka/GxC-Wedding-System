import { a, defineData, type ClientSchema } from "@aws-amplify/backend";
import { lookupInvitation } from "../functions/lookup-invitation/resource";
import { submitRsvp } from "../functions/submit-rsvp/resource";
import { sendInvitation } from "../functions/send-invitation/resource";
import { seating } from "../functions/seating/resource";
import { sendReminder } from "../functions/send-reminder/resource";

const schema = a
  .schema({
    Invitation: a
      .model({
        primaryGuestName: a.string().required(),
        phoneNumber: a.string().required(),
        whatsappOptIn: a.boolean(),
        maximumPartySize: a.integer().required(),

        confirmedPartySize: a.integer(),
        guestNames: a.string().array(),
        rsvpStatus: a.enum(["PENDING", "ATTENDING", "DECLINED"]),

        invitationSentAt: a.datetime(),
        reminderSentAt: a.datetime(),
        whatsappDeliveryStatus: a.string(),
        whatsappMessageId: a.string(),
        whatsappSendAttemptId: a.string(),
        whatsappStatusRank: a.integer(),
        whatsappStatusAt: a.datetime(),
        seatingTableId: a.id(),
      })
      .authorization((allow) => [allow.group("ADMINS")]),

    WhatsAppMessage: a
      .model({
        invitationID: a.id().required(),
        phoneNumber: a.string().required(),
        messageType: a.string().required(),
        batchID: a.string().required(),
        metaMessageID: a.string(),
        status: a.string().required(),
        statusRank: a.integer(),
        sentAt: a.datetime(),
        deliveredAt: a.datetime(),
        readAt: a.datetime(),
        failedAt: a.datetime(),
        failureReason: a.string(),
      })
      .secondaryIndexes((index) => [
        index("invitationID"),
        index("batchID"),
        index("metaMessageID"),
      ])
      .authorization((allow) => [allow.group("ADMINS")]),

    Guest: a
      .model({
        invitationID: a.id().required(),
        guestNumber: a.integer().required(),
        name: a.string().required(),
        isPrimary: a.boolean().required(),
        isActive: a.boolean().required(),
        seatingTableID: a.id(),
      })
      .secondaryIndexes((index) => [
        index("invitationID").sortKeys(["guestNumber"]),
        index("seatingTableID"),
      ])
      .authorization((allow) => [allow.group("ADMINS")]),

    SeatingTable: a
      .model({
        name: a.string().required(),
        capacity: a.integer().required(),
      })
      .authorization((allow) => [allow.group("ADMINS")]),

    InvitationLookupResult: a.customType({
      primaryGuestName: a.string().required(),
      maximumPartySize: a.integer().required(),
      confirmedPartySize: a.integer(),
      guestNames: a.string().array(),
      rsvpStatus: a.string().required(),
    }),

    RsvpResponse: a.enum(["ATTENDING", "DECLINED"]),

    RsvpSubmissionResult: a.customType({
      success: a.boolean().required(),
      rsvpStatus: a.ref("RsvpResponse").required(),
      confirmedPartySize: a.integer().required(),
      guestNames: a.string().required().array().required(),
    }),

    sendInvitation: a
      .mutation()
      .arguments({
        code: a.id().required(),
      })
      .returns(a.string())
      .authorization((allow) => [allow.group("ADMINS")])
      .handler(a.handler.function(sendInvitation)),

    submitRsvp: a.mutation().arguments({
      code: a.id().required(),
      status: a.ref("RsvpResponse").required(),
      partySize: a.integer().required(),
      guestNames: a.string().required().array().required(),
    })
      .returns(a.ref("RsvpSubmissionResult"))
      .authorization((allow) => [allow.guest()])
      .handler(a.handler.function(submitRsvp)),

    lookupInvitation: a
      .query()
      .arguments({
        code: a.id().required(),
      })
      .returns(a.ref("InvitationLookupResult"))
      .authorization((allow) => [allow.guest()])
      .handler(a.handler.function(lookupInvitation)),

    assignGuestToTable: a
      .mutation()
      .arguments({ guestID: a.id().required(), seatingTableID: a.id().required() })
      .returns(a.boolean())
      .authorization((allow) => [allow.group("ADMINS")])
      .handler(a.handler.function(seating)),

    removeGuestFromTable: a
      .mutation()
      .arguments({ guestID: a.id().required() })
      .returns(a.boolean())
      .authorization((allow) => [allow.group("ADMINS")])
      .handler(a.handler.function(seating)),

    sendAttendanceReminders: a
      .mutation()
      .returns(a.string())
      .authorization((allow) => [allow.group("ADMINS")])
      .handler(a.handler.function(sendReminder)),
  });

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
