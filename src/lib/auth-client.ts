import { createAuthClient } from "better-auth/react";

// Same-origin by default: this keeps Preview deployments on their own host.
export const authClient = createAuthClient();
