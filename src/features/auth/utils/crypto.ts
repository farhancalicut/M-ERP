export async function hashPassword(password: string): Promise<{ hash: string; salt: string; iterations: number }> {
  const enc = new TextEncoder();
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iterations = 100000;
  
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits", "deriveKey"]
  );

  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  const hashArray = Array.from(new Uint8Array(derivedBits));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  const saltArray = Array.from(salt);
  const saltHex = saltArray.map(b => b.toString(16).padStart(2, '0')).join('');

  return { hash: hashHex, salt: saltHex, iterations };
}

export async function verifyPassword(password: string, hashHex: string, saltHex: string, iterations: number): Promise<boolean> {
  const enc = new TextEncoder();
  const salt = new Uint8Array(saltHex.match(/.{1,2}/g)!.map(byte => parseInt(byte, 16)));
  
  const keyMaterial = await window.crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    { name: "PBKDF2" },
    false,
    ["deriveBits", "deriveKey"]
  );

  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: salt,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    256
  );

  const derivedHashArray = Array.from(new Uint8Array(derivedBits));
  const derivedHashHex = derivedHashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  return hashHex === derivedHashHex;
}

/**
 * Generate a digits-only temporary password/PIN so users do not confuse
 * lookalike characters such as "i", "l", "1", "O", and "0".
 */
export function generateTemporaryPassword(length: number = 8): string {
  const digits = "0123456789";
  let result = "";
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;

  if (cryptoObj && cryptoObj.getRandomValues) {
    const buf = new Uint32Array(1);
    while (result.length < length) {
      cryptoObj.getRandomValues(buf);
      const val = buf[0]!;
      if (val < 4294967290) {
        result += digits[val % 10]!;
      }
    }
    return result;
  }

  for (let i = 0; i < length; ++i) {
    result += digits.charAt(Math.floor(Math.random() * 10));
  }
  return result;
}
