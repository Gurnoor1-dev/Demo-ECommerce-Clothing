import { createAuthClient } from "better-auth/react";
import { emailOTPClient } from "better-auth/client/plugins";

// Same-origin by default: this keeps Preview deployments on their own host.
export const authClient = createAuthClient({
  plugins: [emailOTPClient()],
});
