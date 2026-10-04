# Invitation delivery tracking

Deploy the backend and frontend together using the existing Amplify pipeline. This adds optional Invitation fields and grants the sending and webhook functions UpdateItem access. Existing guest records are preserved. Regenerate local amplify_outputs.json after deploying the backend so local admin clients include the new fields.

New sends claim a unique attempt before contacting Meta. The request includes correlation data that signed status callbacks use to update the correct invitation without matching phone numbers. Accepted requests save the message ID and invitationSentAt (API acceptance time, not proof of delivery). The webhook records sent, failed, delivered, or read plus the event timestamp. It can arrive before the send request finishes. Conditional writes reject callbacks from older attempts and prevent duplicate or less advanced events from overwriting current status. Delivery/read confirmations take precedence over failures.

The dashboard displays persisted status after refreshing. Accepted, sending, unknown, sent, delivered and read invitations cannot be selected again. Failed invitations can be retried. Requests whose outcome is uncertain remain blocked from resending; check Meta delivery/log evidence before an administrator clears whatsappSendAttemptId and whatsappDeliveryStatus to allow another attempt. Do not reset these fields just because a request timed out.

Old sends have no saved correlation or message ID and are not automatically backfilled. Do not resend them to populate tracking. Recover their history from existing logs separately where reliable evidence is available.

After deployment, send one explicitly approved test invitation, refresh the dashboard, and verify its status persists and advances when the signed webhook arrives. No live invitations were sent during local validation.
