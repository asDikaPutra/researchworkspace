import type { NewProject } from "./api";
import type { ResearchContext } from "./draft-context";
import type { Entry } from "./entries";

// Explicit allowlist. Never serialize a file, extracted text, consent or session.
export type Progress = {
  entry: Entry;
  choosing: boolean;
  degree: NewProject["degree"];
  name: string;
  field: string;
  stage?: NewProject["stage"];
  language: NewProject["language"];
  manual: ResearchContext;
  reattach: boolean;
  requestId: string;
  deferred?: boolean;
};

const lifetime = 7 * 24 * 60 * 60 * 1000;
const storageKey = (accountId: string) => "risetku:onboarding:v1:" + accountId;

function encode(bytes: Uint8Array) {
  return btoa(Array.from(bytes, (n) => String.fromCharCode(n)).join(""));
}

function decode(text: string) {
  return Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0));
}

export function forgetOnboarding(accountId: string) {
  try {
    localStorage.removeItem(storageKey(accountId));
  } catch {
    // Browser storage may be disabled.
  }
}

export async function openRecovery(accountId: string, material: string) {
  const key = storageKey(accountId);
  try {
    const cipher = await crypto.subtle.importKey(
      "jwk",
      { kty: "oct", k: material },
      "AES-GCM",
      false,
      ["encrypt", "decrypt"],
    );
    let stored = localStorage.getItem(key);
    let current: Progress | undefined;
    if (stored) {
      try {
        const { iv, data } = JSON.parse(stored);
        const plain = await crypto.subtle.decrypt(
          { name: "AES-GCM", iv: decode(iv) },
          cipher,
          decode(data),
        );
        const saved = JSON.parse(new TextDecoder().decode(plain));
        if (saved.expires > Date.now()) current = saved.progress;
      } catch {
        // An expired key or damaged record must not block a new project.
      }
      if (!current && localStorage.getItem(key) === stored) {
        localStorage.removeItem(key);
        stored = null;
      }
    }

    let version = 0;
    return {
      get current() {
        return current;
      },
      async save(progress: Progress) {
        current = progress;
        const write = ++version;
        try {
          const iv = crypto.getRandomValues(new Uint8Array(12));
          const plain = new TextEncoder().encode(
            JSON.stringify({ progress, expires: Date.now() + lifetime }),
          );
          const data = await crypto.subtle.encrypt(
            { name: "AES-GCM", iv },
            cipher,
            plain,
          );
          // A later edit, a reset or a different tab may have won the race.
          if (write !== version || localStorage.getItem(key) !== stored)
            return false;
          const next = JSON.stringify({
            iv: encode(iv),
            data: encode(new Uint8Array(data)),
          });
          localStorage.setItem(key, next);
          stored = next;
          return true;
        } catch {
          return false;
        }
      },
      clear() {
        ++version;
        current = undefined;
        try {
          if (localStorage.getItem(key) === stored) {
            localStorage.removeItem(key);
            stored = null;
          }
        } catch {
          // Continue even if storage permissions changed.
        }
      },
    };
  } catch {
    // Do not fall back to storing plaintext.
    return undefined;
  }
}

export type Recovery = NonNullable<Awaited<ReturnType<typeof openRecovery>>>;
