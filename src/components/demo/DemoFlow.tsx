// src/components/demo/DemoFlow.tsx
import React, { useState } from 'react';
import { buildSignedEvent, buildSignedTransfer, buildSignedRetire } from '@/lib/crypto';

// ---------------- basic API client ----------------
const BASE_URL = (import.meta as any).env?.VITE_API_BASE ?? 'http://127.0.0.1:5000';

async function okJson(res: Response) {
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

const api = {
  health: async () => okJson(await fetch(`${BASE_URL}/api/v1/health`, { cache: 'no-store' })),
  generateKey: async () =>
    okJson(await fetch(`${BASE_URL}/api/v1/keys/ed25519`, { method: 'POST' })) as Promise<{
      private_seed_hex: string;
      public_key_pem: string;
      public_key_raw_b64?: string;
    }>,
  createAccount: async (b: { name: string; role: 'producer' | 'buyer'; public_key_pem: string }) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/accounts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      })
    ),
  registerSensor: async (b: {
    name: string;
    electrolyzer_id: string;
    owner_account_id: string;
    public_key_pem: string;
  }) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/sensors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      })
    ),
  uploadEvidence: async (file: File) => {
    const form = new FormData();
    form.append('file', file, file.name);
    return okJson(await fetch(`${BASE_URL}/api/v1/evidence/upload`, { method: 'POST', body: form }));
  },
  createEvent: async (b: any) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/events`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      })
    ),
  mint: async (event_id: string) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/credits/mint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id }),
      })
    ),
  transfer: async (b: {
    credit_id: string;
    from_account_id: string;
    to_account_id: string;
    amount_g: number;
    owner_signature_hex: string;
  }) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/credits/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      })
    ),
  retire: async (b: {
    credit_id: string;
    owner_account_id: string;
    amount_g: number;
    reason: string;
    owner_signature_hex: string;
  }) =>
    okJson(
      await fetch(`${BASE_URL}/api/v1/credits/retire`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(b),
      })
    ),
  closeBlock: async () => okJson(await fetch(`${BASE_URL}/api/v1/blocks/close`, { method: 'POST' })),
};

// ---------------- helpers ----------------
function hexToBytes(h: string) {
  const a = new Uint8Array(h.length / 2);
  for (let i = 0; i < a.length; i++) a[i] = parseInt(h.substr(i * 2, 2), 16);
  return a;
}

// "YYYY-MM-DDTHH:MM:SS.ffffff" (UTC, no 'Z')
const toMicrosUTC = (d: Date) => {
  const p2 = (n: number) => String(n).padStart(2, '0');
  const p3 = (n: number) => String(n).padStart(3, '0');
  return (
    `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}` +
    `T${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}.${p3(
      d.getUTCMilliseconds()
    )}000`
  );
};

// ---------------- UI types ----------------
type StepKey =
  | 'health'
  | 'producer'
  | 'buyer'
  | 'sensor'
  | 'evidence'
  | 'event'
  | 'mint'
  | 'block1'
  | 'transfer'
  | 'block2'
  | 'retire'
  | 'block3';

type Step = {
  title: string;
  desc: string;
  status: 'idle' | 'running' | 'success' | 'error';
  result?: any;
  error?: string;
};

// ---------------- component ----------------
export default function DemoFlow() {
  const [steps, setSteps] = useState<Record<StepKey, Step>>({
    health: { title: 'Health Check', desc: 'Verify API connectivity', status: 'idle' },
    producer: { title: 'Create Producer', desc: 'Register hydrogen producer account', status: 'idle' },
    buyer: { title: 'Create Buyer', desc: 'Register carbon credit buyer account', status: 'idle' },
    sensor: { title: 'Register Sensor', desc: 'Register production sensor', status: 'idle' },
    evidence: { title: 'Upload Evidence', desc: 'Upload supporting documentation', status: 'idle' },
    event: { title: 'Create Event', desc: 'Record hydrogen production event', status: 'idle' },
    mint: { title: 'Mint Credits', desc: 'Generate carbon credits from event', status: 'idle' },
    block1: { title: 'Close Block #1', desc: 'Activate event + mint', status: 'idle' },
    transfer: { title: 'Transfer Credits', desc: 'Move credits to buyer', status: 'idle' },
    block2: { title: 'Close Block #2', desc: 'Finalize transfer', status: 'idle' },
    retire: { title: 'Retire Credits', desc: 'Permanently retire credits', status: 'idle' },
    block3: { title: 'Close Block #3', desc: 'Anchor retire', status: 'idle' },
  });
  const updateStep = (k: StepKey, patch: Partial<Step>) =>
    setSteps((s) => ({ ...s, [k]: { ...s[k], ...patch } }));
  const [running, setRunning] = useState(false);

  async function runDemo() {
    setRunning(true);

    let producerId = '';
    let buyerId = '';
    let sensorId = '';
    let evidenceId = '';
    let eventId = '';
    let creditId = ''; // spendable output id from mint/transfer

    let producerPriv!: Uint8Array;
    let buyerPriv!: Uint8Array;
    let sensorPriv!: Uint8Array;

    try {
      // 1) Health
      updateStep('health', { status: 'running' });
      const health = await api.health();
      updateStep('health', { status: 'success', result: health });

      // 2) Producer (server key)
      updateStep('producer', { status: 'running' });
      const prodKey = await api.generateKey();
      producerPriv = hexToBytes(prodKey.private_seed_hex);
      const producer = await api.createAccount({
        name: 'Demo Producer',
        role: 'producer',
        public_key_pem: prodKey.public_key_pem,
      });
      producerId = producer.id ?? producer._id ?? producer.account_id;
      updateStep('producer', { status: 'success', result: producer });

      // 3) Buyer (server key)
      updateStep('buyer', { status: 'running' });
      const buyKey = await api.generateKey();
      buyerPriv = hexToBytes(buyKey.private_seed_hex);
      const buyer = await api.createAccount({
        name: 'Demo Buyer',
        role: 'buyer',
        public_key_pem: buyKey.public_key_pem,
      });
      buyerId = buyer.id ?? buyer._id ?? buyer.account_id;
      updateStep('buyer', { status: 'success', result: buyer });

      // 4) Sensor (server key, unique electrolyzer id per run)
      updateStep('sensor', { status: 'running' });
      const sensKey = await api.generateKey();
      sensorPriv = hexToBytes(sensKey.private_seed_hex);
      const electrolyzerId = `EL-DEMO-${Date.now().toString(36).toUpperCase()}`;
      const sensor = await api.registerSensor({
        name: 'Demo Sensor',
        electrolyzer_id: electrolyzerId,
        owner_account_id: producerId,
        public_key_pem: sensKey.public_key_pem,
      });
      sensorId = sensor.id ?? sensor._id ?? sensor.sensor_id;
      updateStep('sensor', { status: 'success', result: sensor });

      // 5) Evidence (tiny text file)
      updateStep('evidence', { status: 'running' });
      const file = new File([`demo evidence ${new Date().toISOString()}`], 'demo-evidence.txt', {
        type: 'text/plain',
      });
      const evidence = await api.uploadEvidence(file);
      evidenceId = evidence.id ?? evidence._id ?? evidence.evidence_id;
      updateStep('evidence', { status: 'success', result: evidence });

      // 6) Event (Python-style canonical via buildSignedEvent)
      updateStep('event', { status: 'running' });
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
      const unsignedEvent = {
        sensor_id: sensorId,
        start_time: toMicrosUTC(oneHourAgo),
        end_time: toMicrosUTC(now),
        energy_kwh: 1000.0,
        hydrogen_kg: 20.0,
        evidence_id: evidenceId,
      };
      const signedEvent = await buildSignedEvent(unsignedEvent, sensorPriv);
      const event = await api.createEvent(signedEvent);
      eventId = event.id ?? event._id ?? event.event_id;
      updateStep('event', { status: 'success', result: event });

      // 7) Mint → credit_id comes directly from response
      updateStep('mint', { status: 'running' });
      const mintRes = await api.mint(eventId);
      // your server (per tester) returns credit_id & amount_g
      creditId = mintRes.credit_id ?? creditId;
      updateStep('mint', { status: 'success', result: mintRes });

      // 8) Close Block #1 (activate)
      updateStep('block1', { status: 'running' });
      const blk1 = await api.closeBlock();
      updateStep('block1', { status: 'success', result: blk1 });

      // 9) Transfer (producer → buyer), sign with producer key
      updateStep('transfer', { status: 'running' });
      const transferUnsigned = {
        credit_id: creditId,
        from_account_id: producerId,
        to_account_id: buyerId,
        amount_g: 5000, // ensure <= minted amount_g (usually 20000)
      };
      const signedTransfer = await buildSignedTransfer(transferUnsigned, producerPriv);
      const transferRes = await api.transfer(signedTransfer);
      // use to_credit_id if returned; fall back to same id otherwise
      creditId = transferRes.to_credit_id ?? transferRes.credit_id ?? creditId;
      updateStep('transfer', { status: 'success', result: transferRes });

      // 10) Close Block #2 (finalize transfer)
      updateStep('block2', { status: 'running' });
      const blk2 = await api.closeBlock();
      updateStep('block2', { status: 'success', result: blk2 });

      // 11) Retire (buyer retires), sign with buyer key
      updateStep('retire', { status: 'running' });
      const retireUnsigned = {
        credit_id: creditId,
        owner_account_id: buyerId,
        amount_g: 3000,
        reason: 'Demo retirement for offset claims',
      };
      const retireSigned = await buildSignedRetire(retireUnsigned, buyerPriv);
      const retireRes = await api.retire(retireSigned);
      updateStep('retire', { status: 'success', result: retireRes });

      // 12) Close Block #3 (anchor retire)
      updateStep('block3', { status: 'running' });
      const blk3 = await api.closeBlock();
      updateStep('block3', { status: 'success', result: blk3 });
    } catch (err: any) {
      const msg = String(err?.message ?? err);
      const order: StepKey[] = [
        'health',
        'producer',
        'buyer',
        'sensor',
        'evidence',
        'event',
        'mint',
        'block1',
        'transfer',
        'block2',
        'retire',
        'block3',
      ];
      for (const k of order) {
        if (steps[k].status === 'running') {
          updateStep(k, { status: 'error', error: msg });
          break;
        }
      }
      console.error('[demo failed]', err);
    } finally {
      setRunning(false);
    }
  }

  const entries = Object.entries(steps) as [StepKey, Step][];

  return (
    <div className="p-6 space-y-4">
      <h1 className="text-2xl font-semibold">End-to-End Demo Flow</h1>
      <p className="text-gray-500">Complete carbon credit lifecycle demonstration</p>

      <button
        onClick={runDemo}
        disabled={running}
        className="px-4 py-2 rounded-lg bg-black text-white disabled:opacity-50"
      >
        {running ? 'Running…' : 'Run Complete Demo'}
      </button>

      <div className="divide-y border rounded-lg">
        {entries.map(([k, s], idx) => (
          <div key={k} className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-medium">
                  {idx + 1}. {s.title}
                </div>
                <div className="text-sm text-gray-500">{s.desc}</div>
              </div>
              <div
                className={{
                  idle: 'text-gray-400',
                  running: 'text-blue-500',
                  success: 'text-green-600',
                  error: 'text-red-600',
                }[s.status]}
              >
                {s.status}
              </div>
            </div>

            {s.result && (
              <pre className="mt-2 p-3 bg-gray-50 rounded text-xs overflow-auto">
                {JSON.stringify(s.result, null, 2)}
              </pre>
            )}
            {s.error && (
              <pre className="mt-2 p-3 bg-red-50 rounded text-xs text-red-700 overflow-auto">
                {s.error}
              </pre>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
