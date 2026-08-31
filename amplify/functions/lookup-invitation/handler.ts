import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import { getAmplifyDataClientConfig } from "@aws-amplify/backend/function/runtime";
import { env } from "$amplify/env/lookup-invitation";

import type { Schema } from "../../data/resource";
const { resourceConfig, libraryOptions } = await getAmplifyDataClientConfig(env);

Amplify.configure(resourceConfig, libraryOptions);

const client = generateClient<Schema>();

export const handler: Schema["lookupInvitation"]["functionHandler"] = async(event,) => {
    const {code} = event.arguments;
    const {data: invitation,errors} = await client.models.Invitation.get({id:code});

    if(errors?.length){
        console.error("Invitation lookup failed", errors);
        throw new Error("Unable to look up invitation");
    }

    if(!invitation){
        return null;
    }

    return{
    primaryGuestName: invitation.primaryGuestName,
    maximumPartySize: invitation.maximumPartySize,
    confirmedPartySize: invitation.confirmedPartySize,
    guestNames: invitation.guestNames ?? [],
    rsvpStatus: invitation.rsvpStatus ?? "PENDING",
  };
};
