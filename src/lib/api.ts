const BASE_URL = import.meta.env?.VITE_API_BASE ?? 'http://127.0.0.1:5000';

export function formatISOTimeMicrosUTC(d: Date): string {
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const pad3 = (n: number) => String(n).padStart(3, '0');
  const Y = d.getUTCFullYear();
  const M = pad2(d.getUTCMonth() + 1);
  const D = pad2(d.getUTCDate());
  const h = pad2(d.getUTCHours());
  const m = pad2(d.getUTCMinutes());
  const s = pad2(d.getUTCSeconds());
  const ms = pad3(d.getUTCMilliseconds());
  return `${Y}-${M}-${D}T${h}:${m}:${s}.${ms}000`; // 6-digit micros, no 'Z'
}

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}
async function okJson(res: Response) {
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
async function handleResponse(response: Response) {
  if (!response.ok) {
    const text = await response.text();
    throw new ApiError(response.status, text);
  }
  return response.json();
}
export const api = {
  async get(path: string) {
    const response = await fetch(`${BASE_URL}${path}`);
    return handleResponse(response);
  },
  async post(path: string, body?: any) {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return handleResponse(response);
  },
  async upload(path: string, file: File) {
    const formData = new FormData();
    formData.append('file', file, file.name);
    const response = await fetch(`${BASE_URL}${path}`, { method: 'POST', body: formData });
    return handleResponse(response);
  }
};
// EXACT timestamp style used by the Python tester (no millis, no Z)
export function formatISOTime(date: Date): string {
  return date.toISOString().replace(/\.\d{3}Z$/, '').replace(/Z$/, '');
}

export function getQuickTimes() {
  const now = new Date();
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  return {
    now: formatISOTime(now),
    oneHourAgo: formatISOTime(oneHourAgo)
  };
}
// API endpoints
export const carbonApi = {
  // Health
    async generateKey() {
    const r = await fetch(`${BASE_URL}/api/v1/keys/ed25519`, { method: 'POST' });
    return okJson(r) as Promise<{
      private_seed_hex: string;
      public_key_pem: string;
      public_key_raw_b64: string;
    }>;
  },
  async createAccount(body: {name: string; role: string; public_key_pem: string}) {
    const r = await fetch(`${BASE_URL}/api/v1/accounts`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(body),
    });
    return okJson(r);
  },
  health: () => api.get('/api/v1/health'),
async getAccountBalance(accountId: string) {
    const r = await fetch(`${BASE_URL}/api/v1/accounts/${accountId}/balance`);
    return okJson(r); // expect { credits:[{credit_id, amount_g, ...}], ... } or similar
  },
  async retireCredits(body: {
    credit_id: string;
    owner_account_id: string;
    amount_g: number;
    reason: string;
    owner_signature_hex: string;
  }) {
    const r = await fetch(`${BASE_URL}/api/v1/credits/retire`, {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify(body),
    });
    return okJson(r);
  },
  // // Accounts
  // createAccount: (data: { name: string; role: 'producer' | 'buyer' | 'verifier'; public_key_pem: string }) =>
  //   api.post('/api/v1/accounts', data),
  
  getBalance: (accountId: string) => api.get(`/api/v1/accounts/${accountId}/balance`),

  // Sensors
  createSensor: (data: { name: string; electrolyzer_id: string; owner_account_id: string; public_key_pem: string }) =>
    api.post('/api/v1/sensors', data),
  
  getSensors: () => api.get('/api/v1/sensors'),

  // Evidence
  uploadEvidence: (file: File) => api.upload('/api/v1/evidence/upload', file),

  // Events
  createEvent: (data: any) => api.post('/api/v1/events', data),

  // Credits
  mintCredit: (data: { event_id: string }) => api.post('/api/v1/credits/mint', data),
  
  transferCredit: (data: any) => api.post('/api/v1/credits/transfer', data),
  
  retireCredit: (data: any) => api.post('/api/v1/credits/retire', data),

  // Blocks
  closeBlock: (data?: { note?: string }) => api.post('/api/v1/blocks/close', data || {}),
  
  getLatestBlock: () => api.get('/api/v1/blocks/latest'),
  
  getBlockTxs: (blockId: string) => api.get(`/api/v1/blocks/${blockId}/txs`),

  // State Tree
  getStateRoot: () => api.get('/api/v2/state/root'),
  
  getStateProof: (accountId: string) => api.get(`/api/v2/state/proof/${accountId}`),

  // Marketplace
  createOffer: (data: { producer_id: string; credit_id: string; amount_g: number; price_per_g: number }) =>
    api.post('/api/v1/market/offers', data),
  
  getOffers: () => api.get('/api/v1/market/offers'),
  
  buyCredit: (data: { buyer_id: string; offer_id: string; amount_g: number }) =>
    api.post('/api/v1/market/buy', data),

  // Reports
  getRetirements: () => api.get('/api/v1/reports/retirements'),
};

