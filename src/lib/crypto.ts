// src/lib/crypto.ts
import nacl from 'tweetnacl';

/* ---------------- Types ---------------- */
export interface KeyPair {
  privateKey: Uint8Array;   // 32-byte seed
  publicKey: Uint8Array;    // 32-byte raw Ed25519 public key
  publicKeyPem: string;     // SPKI PEM
}

/* -------- SPKI (Ed25519, OID 1.3.101.112) -------- */
function ed25519PublicKeyToSpkiDer(raw32: Uint8Array): Uint8Array {
  const algId = new Uint8Array([0x30,0x05,0x06,0x03,0x2B,0x65,0x70]); // 1.3.101.112
  const bitString = new Uint8Array(2 + 1 + raw32.length);
  bitString[0] = 0x03; bitString[1] = 1 + raw32.length; bitString[2] = 0x00;
  bitString.set(raw32, 3);
  const spki = new Uint8Array(2 + algId.length + bitString.length);
  spki[0] = 0x30; spki[1] = algId.length + bitString.length;
  spki.set(algId, 2);
  spki.set(bitString, 2 + algId.length);
  return spki;
}

function derToPem(der: Uint8Array, label: string): string {
  let s = ''; for (let i=0;i<der.length;i++) s += String.fromCharCode(der[i]);
  const b64 = btoa(s);
  const lines = b64.match(/.{1,64}/g) ?? [];
  return `-----BEGIN ${label}-----\n${lines.join('\n')}\n-----END ${label}-----`;
}

/* -------- Keygen -------- */
export async function generateKeyPair(): Promise<KeyPair> {
  const seed = new Uint8Array(32);
  if (!globalThis.crypto?.getRandomValues) throw new Error('WebCrypto RNG missing');
  globalThis.crypto.getRandomValues(seed);
  const kp = nacl.sign.keyPair.fromSeed(seed);
  const spkiDer = ed25519PublicKeyToSpkiDer(kp.publicKey);
  const publicKeyPem = derToPem(spkiDer, 'PUBLIC KEY');
  return { privateKey: seed, publicKey: kp.publicKey, publicKeyPem };
}

/* -------- Canonical JSON helpers -------- */
export function canonicalJSONString(input: any): string {
  function sortValue(v: any): any {
    if (v === null || typeof v !== 'object') return v;
    if (Array.isArray(v)) return v.map(sortValue);
    const o: Record<string, any> = {};
    for (const k of Object.keys(v).sort()) o[k] = sortValue(v[k]);
    return o;
  }
  return JSON.stringify(sortValue(input));
}

/** Python-style canonical for *event*:
 * - sorted keys
 * - energy_kwh & hydrogen_kg forced to float tokens (1000.0)
 * - strings/other fields JSON-escaped like JSON.stringify
 */
function pythonStyleCanonicalEvent(obj: {
  sensor_id: string;
  start_time: string;
  end_time: string;
  energy_kwh: number;
  hydrogen_kg: number;
  evidence_id: string;
}): string {
  // ensure the two numeric fields render as 1-decimal floats like Python's 1000.0
  const float = (n: number) => {
    if (!Number.isFinite(n)) throw new Error('non-finite number');
    // ints -> x.0 ; non-ints -> as-is (trim trailing zeros)
    if (Number.isInteger(n)) return n.toFixed(1);
    // keep JS shortest form (Python repr is also minimal for simple cases)
    return String(n);
  };

  // JSON-safe string
  const js = (s: string) => JSON.stringify(s);

  // keys must be sorted as backend shows in payload_canonical:
  // "end_time","energy_kwh","evidence_id","hydrogen_kg","sensor_id","start_time"
  const parts: string[] = [];
  parts.push(`"end_time":${js(obj.end_time)}`);
  parts.push(`"energy_kwh":${float(obj.energy_kwh)}`);
  parts.push(`"evidence_id":${js(obj.evidence_id)}`);
  parts.push(`"hydrogen_kg":${float(obj.hydrogen_kg)}`);
  parts.push(`"sensor_id":${js(obj.sensor_id)}`);
  parts.push(`"start_time":${js(obj.start_time)}`);
  return `{${parts.join(",")}}`;
}

/* -------- Signing -------- */
function bytesToHex(b: Uint8Array): string {
  let s = ''; for (let i=0;i<b.length;i++) s += b[i].toString(16).padStart(2,'0');
  return s;
}

export async function signHex(privateKeySeed32: Uint8Array, canonical: string): Promise<string> {
  if (privateKeySeed32.length !== 32) throw new Error('Ed25519 seed must be 32 bytes');
  const { secretKey } = nacl.sign.keyPair.fromSeed(privateKeySeed32);
  const msg = new TextEncoder().encode(canonical);
  const sig = nacl.sign.detached(msg, secretKey);
  return bytesToHex(sig);
}

/* -------- Domain builders -------- */
export type ISO8601 = string;

export interface EventUnsigned {
  sensor_id: string;
  start_time: ISO8601;
  end_time: ISO8601;
  energy_kwh: number;
  hydrogen_kg: number;
  evidence_id: string;
}
export interface EventSigned extends EventUnsigned { sensor_signature_hex: string; }

export interface TransferUnsigned {
  credit_id: string;
  from_account_id: string;
  to_account_id: string;
  amount_g: number;
}
export interface RetireUnsigned {
  credit_id: string;
  owner_account_id: string;
  amount_g: number;
  reason: string;
}
export interface OwnerSigned { owner_signature_hex: string; }

export async function buildSignedEvent(
  payload: EventUnsigned,
  sensorPrivateKeySeed32: Uint8Array
): Promise<EventSigned> {
  const canonical = pythonStyleCanonicalEvent(payload);
  const sensor_signature_hex = await signHex(sensorPrivateKeySeed32, canonical);
  return { ...payload, sensor_signature_hex };
}

export async function buildSignedTransfer(
  payload: TransferUnsigned,
  ownerPrivateKeySeed32: Uint8Array
): Promise<TransferUnsigned & OwnerSigned> {
  // transfers/retire use normal canonical JSON (backend usually keeps integers)
  const canonical = canonicalJSONString(payload);
  const owner_signature_hex = await signHex(ownerPrivateKeySeed32, canonical);
  return { ...payload, owner_signature_hex };
}

export async function buildSignedRetire(
  payload: RetireUnsigned,
  ownerPrivateKeySeed32: Uint8Array
): Promise<RetireUnsigned & OwnerSigned> {
  const canonical = canonicalJSONString(payload);
  const owner_signature_hex = await signHex(ownerPrivateKeySeed32, canonical);
  return { ...payload, owner_signature_hex };
}

/* -------- Legacy PEM helpers (kept for compatibility) -------- */
export function uint8ArrayToPem(key: Uint8Array, type: string): string {
  const b64 = btoa(String.fromCharCode(...key));
  return `-----BEGIN ${type}-----\n${b64}\n-----END ${type}-----`;
}

export function pemToUint8Array(pem: string): Uint8Array {
  const base64 = pem.replace(/-----BEGIN [^-]+-----/, '')
                    .replace(/-----END [^-]+-----/, '')
                    .replace(/\s/g, '');
  const binary = atob(base64);
  return new Uint8Array([...binary].map(c => c.charCodeAt(0)));
}

/* -------- Local key storage -------- */
export const keyStorage = {
  saveKeyPair(id: string, keyPair: KeyPair) {
    localStorage.setItem(`keypair_${id}`, JSON.stringify({
      privateKey: Array.from(keyPair.privateKey),
      publicKey: Array.from(keyPair.publicKey),
      publicKeyPem: keyPair.publicKeyPem
    }));
  },
  loadKeyPair(id: string): KeyPair | null {
    const raw = localStorage.getItem(`keypair_${id}`);
    if (!raw) return null;
    try {
      const p = JSON.parse(raw);
      return {
        privateKey: new Uint8Array(p.privateKey),
        publicKey: new Uint8Array(p.publicKey),
        publicKeyPem: p.publicKeyPem
      };
    } catch { return null; }
  },
  clearAll() {
    Object.keys(localStorage).filter(k => k.startsWith('keypair_'))
      .forEach(k => localStorage.removeItem(k));
  }
};
