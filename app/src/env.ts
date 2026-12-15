import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  FEE_PAYER_SECRET: {
    description:
      "Secret key (S...) of the account that pays transaction fees. Optional on testnet: without it the server uses a throwaway Friendbot-funded key.",
    schema: (value) => (value ? value : undefined),
  },
});
