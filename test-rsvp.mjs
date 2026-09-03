import { Amplify } from "aws-amplify";
import { generateClient } from "aws-amplify/data";
import outputs from "./amplify_outputs.json" with { type: "json" };

Amplify.configure(outputs);

const client = generateClient();
const code = process.argv[2];

if (!code) {
  throw new Error("Pass your test invitation ID after the filename");
}

const { data, errors } = await client.mutations.submitRsvp(
  {
    code,
    status: "ATTENDING",
    partySize:1,
    guestNames: [],
  },
  { authMode: "identityPool" },
);

if (errors?.length) {
  console.error(errors);
  process.exitCode = 1;
} else if (!data?.success) {
  throw new Error("The mutation did not confirm success");
} else {
  console.log(data);
}