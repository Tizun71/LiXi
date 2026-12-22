import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  FEE_PAYER_SECRET: {
    description:
      "Secret key (S...) of the account that pays transaction fees. Optional on testnet: without it the server uses a throwaway Friendbot-funded key.",
    schema: (value) => (value ? value : undefined),
  },
  FEE_PAYER_CHANNELS: {
    description:
      "How many fee payer accounts submit side by side (1 to 16, default 4). Each one has its own sequence number, so more channels means more transactions at once.",
    schema: (value) => (value ? value : undefined),
  },
});
