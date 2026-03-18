import { getApiUrl } from "./query-client";

async function apiFetch(path: string, options?: RequestInit, token?: string | null) {
  const base = getApiUrl();
  const url = `${base}api${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string>),
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  if (res.status === 204) return null;
  return res.json();
}

export const api = {
  transactions: {
    list: (token?: string | null) => apiFetch("/finance/transactions?limit=50", undefined, token),
    create: (data: any, token?: string | null) => apiFetch("/finance/transactions", { method: "POST", body: JSON.stringify(data) }, token),
    delete: (id: number, token?: string | null) => apiFetch(`/finance/transactions/${id}`, { method: "DELETE" }, token),
  },
  goals: {
    list: (token?: string | null) => apiFetch("/finance/goals", undefined, token),
    create: (data: any, token?: string | null) => apiFetch("/finance/goals", { method: "POST", body: JSON.stringify(data) }, token),
    update: (id: number, data: any, token?: string | null) => apiFetch(`/finance/goals/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),
    delete: (id: number, token?: string | null) => apiFetch(`/finance/goals/${id}`, { method: "DELETE" }, token),
  },
  subscriptions: {
    list: (token?: string | null) => apiFetch("/finance/subscriptions", undefined, token),
  },
  budget: {
    get: (token?: string | null) => apiFetch("/finance/budget", undefined, token),
    set: (data: any, token?: string | null) => apiFetch("/finance/budget", { method: "POST", body: JSON.stringify(data) }, token),
  },
  profile: {
    get: (token?: string | null) => apiFetch("/finance/profile", undefined, token),
    save: (data: any, token?: string | null) => apiFetch("/finance/profile", { method: "POST", body: JSON.stringify(data) }, token),
  },
  monthlyPayments: {
    list: (token?: string | null) => apiFetch("/finance/monthly-payments", undefined, token),
    create: (data: any, token?: string | null) => apiFetch("/finance/monthly-payments", { method: "POST", body: JSON.stringify(data) }, token),
    update: (id: number, data: any, token?: string | null) => apiFetch(`/finance/monthly-payments/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),
    delete: (id: number, token?: string | null) => apiFetch(`/finance/monthly-payments/${id}`, { method: "DELETE" }, token),
  },
  cards: {
    list: (token?: string | null) => apiFetch("/finance/cards", undefined, token),
    create: (data: any, token?: string | null) => apiFetch("/finance/cards", { method: "POST", body: JSON.stringify(data) }, token),
    update: (id: number, data: any, token?: string | null) => apiFetch(`/finance/cards/${id}`, { method: "PUT", body: JSON.stringify(data) }, token),
    delete: (id: number, token?: string | null) => apiFetch(`/finance/cards/${id}`, { method: "DELETE" }, token),
    reset: (id: number, token?: string | null) => apiFetch(`/finance/cards/${id}/reset`, { method: "POST" }, token),
    addSpending: (id: number, amount: number, token?: string | null) => apiFetch(`/finance/cards/${id}/spending`, { method: "POST", body: JSON.stringify({ amount }) }, token),
  },
  ai: {
    purchaseEvaluate: (data: any, token?: string | null) => apiFetch("/finance/ai/purchase-evaluate", { method: "POST", body: JSON.stringify(data) }, token),
    scanReceipt: (data: any, token?: string | null) => apiFetch("/finance/ai/scan-receipt", { method: "POST", body: JSON.stringify(data) }, token),
    findDiscounts: (data: any, token?: string | null) => apiFetch("/finance/ai/discounts", { method: "POST", body: JSON.stringify(data) }, token),
  },
  reset: {
    monthExpenses: (token?: string | null) => apiFetch("/finance/reset/month", { method: "DELETE" }, token),
    allExpenses: (token?: string | null) => apiFetch("/finance/reset/all", { method: "DELETE" }, token),
    cardExpenses: (cardId: number, token?: string | null) => apiFetch(`/finance/reset/card/${cardId}`, { method: "DELETE" }, token),
  },
  groups: {
    mine: (token?: string | null) => apiFetch("/groups/mine", undefined, token),
    feed: (token?: string | null) => apiFetch("/groups/feed", undefined, token),
    create: (data: { name: string; emoji?: string }, token?: string | null) =>
      apiFetch("/groups", { method: "POST", body: JSON.stringify(data) }, token),
    join: (code: string, token?: string | null) =>
      apiFetch("/groups/join", { method: "POST", body: JSON.stringify({ code }) }, token),
    leave: (token?: string | null) => apiFetch("/groups/leave", { method: "DELETE" }, token),
  },
};

export interface AttachedImage {
  base64: string;
  mimeType: string;
  uri: string;
}

export async function streamAiChat(
  message: string,
  context: string | undefined,
  token: string | null | undefined,
  onChunk: (text: string) => void,
  images?: AttachedImage[]
) {
  const { fetch: expoFetch } = await import("expo/fetch");
  const base = getApiUrl();
  const response = await expoFetch(`${base}api/finance/ai/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Accept": "text/event-stream",
      ...(token ? { "Authorization": `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      message,
      context,
      images: images?.map(img => ({ base64: img.base64, mimeType: img.mimeType })),
    }),
  });

  if (!response.ok) throw new Error("Failed AI request");
  const reader = response.body?.getReader();
  if (!reader) throw new Error("No reader");

  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const data = line.slice(6);
      if (data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data);
        if (parsed.content) onChunk(parsed.content);
      } catch {}
    }
  }
}
