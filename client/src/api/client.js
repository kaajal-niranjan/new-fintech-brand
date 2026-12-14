let csrfToken = null;

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getCsrfToken() {
  return csrfToken;
}

export function setCsrfToken(token) {
  csrfToken = token || null;
}

async function request(path, { method = "GET", body, signal } = {}) {
  const headers = { accept: "application/json" };
  if (body !== undefined) headers["content-type"] = "application/json";
  if (method !== "GET" && method !== "HEAD" && csrfToken) {
    headers["x-csrf-token"] = csrfToken;
  }

  const response = await fetch(`/api${path}`, {
    method,
    headers,
    credentials: "include",
    signal,
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = payload && payload.error;
    throw new ApiError(
      (error && error.message) || `Request failed (${response.status}).`,
      response.status,
      error && error.code,
      error && error.details
    );
  }

  return payload ? payload.data : null;
}

export const api = {
  session: () => request("/auth/session"),
  login: (body) => request("/auth/login", { method: "POST", body }),
  register: (body) => request("/auth/register", { method: "POST", body }),
  logout: () => request("/auth/logout", { method: "POST" }),
  config: () => request("/config"),
  rate: ({ refresh = false } = {}) => request(`/rate${refresh ? "?refresh=1" : ""}`),
  transactions: ({ type = "all", limit = 25, offset = 0 } = {}) =>
    request(`/transactions?type=${encodeURIComponent(type)}&limit=${limit}&offset=${offset}`),
  createDeposit: (body) => request("/deposits", { method: "POST", body }),
  requestWithdrawal: (body) => request("/withdrawals", { method: "POST", body }),
  topUpWallet: (body) => request("/wallet/topups", { method: "POST", body }),
  transferToPlan: (body) => request("/wallet/transfers", { method: "POST", body }),
  adminOverview: () => request("/admin/overview"),
  adminCreditInterest: (id) => request(`/admin/users/${id}/interest`, { method: "POST" }),
  adminAdjust: (id, body) => request(`/admin/users/${id}/adjustments`, { method: "POST", body }),
  adminSetStatus: (id, status) =>
    request(`/admin/users/${id}/status`, { method: "PATCH", body: { status } }),
  adminApproveWithdrawal: (id) => request(`/admin/withdrawals/${id}/approve`, { method: "POST" }),
  adminRejectWithdrawal: (id) => request(`/admin/withdrawals/${id}/reject`, { method: "POST" }),
  adminCompleteDeposit: (id) => request(`/admin/deposits/${id}/complete`, { method: "POST" }),
  adminAccrual: () => request("/admin/accrual", { method: "POST" }),
  adminSaveConfig: (body) => request("/admin/config", { method: "PATCH", body }),
  adminReset: () => request("/admin/reset", { method: "POST" })
};
