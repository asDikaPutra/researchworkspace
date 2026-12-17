import type { BetterAuthPlugin } from "better-auth";
import { verifyGoogleIdToken } from "better-auth/social-providers";

// Bind Google's authorization-code flow to the nonce Better Auth persists
// alongside the one-time state. Check the signed claims before mapping a user.
export function googleClaims(audience: string): BetterAuthPlugin {
  return {
    id: "risetku-google-claims",
    init(context) {
      const provider = context.socialProviders.find((p) => p.id === "google");
      if (!provider) throw Error("Google belum dikonfigurasi.");
      const authorize = provider.createAuthorizationURL;
      const profile = provider.getUserInfo;
      provider.requiresIdTokenNonce = true;
      provider.issuer = "https://accounts.google.com";
      provider.createAuthorizationURL = async (params) => {
        if (!params.idTokenNonce) throw Error("Nonce tidak tersedia.");
        const url = await authorize(params);
        url.searchParams.set("nonce", params.idTokenNonce);
        return url;
      };
      provider.getUserInfo = async (tokens) => {
        if (!tokens.idToken || !tokens.expectedIdTokenNonce) return null;
        const claims = await verifyGoogleIdToken({
          token: tokens.idToken,
          audience,
          nonce: tokens.expectedIdTokenNonce,
        });
        if (!claims?.sub || !claims.email || claims.email_verified !== true)
          return null;
        return profile(tokens);
      };
    },
  };
}
