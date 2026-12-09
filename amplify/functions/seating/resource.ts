import { defineFunction } from "@aws-amplify/backend";

export const seating = defineFunction({
  name: "seating",
  entry: "./handler.ts",
  resourceGroupName: "data",
});
