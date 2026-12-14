import { FALLBACK_INR_PER_USDT, RATE_CACHE_TTL_MS, RATE_FETCH_TIMEOUT_MS } from "../../../../shared/constants.js";
import { env } from "../../config/env.js";
import { logger } from "../../config/logger.js";
import { ApiError } from "../../utils/http.js";

let cache = { rate: null, at: null, source: null, fetchedAt: 0 };

async function fetchLiveRate() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RATE_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(env.COINGECKO_API_URL, {
      cache: "no-store",
      signal: controller.signal,
      headers: { accept: "application/json" }
    });
    if (!response.ok) throw new Error(`Rate provider returned ${response.status}`);
    const data = await response.json();
    const rate = Number(data?.tether?.inr);
    if (!(rate > 0) || !Number.isFinite(rate)) throw new Error("Rate provider returned an invalid value");
    return Math.round(rate * 100) / 100;
  } finally {
    clearTimeout(timer);
  }
}

export const rateSnapshot = () => ({ rate: cache.rate, at: cache.at, source: cache.source });

export async function getRate({ force = false } = {}) {
  const fresh = cache.rate && Date.now() - cache.fetchedAt < RATE_CACHE_TTL_MS;
  if (!force && fresh) return rateSnapshot();

  try {
    const rate = await fetchLiveRate();
    cache = { rate, at: new Date().toISOString(), source: "CoinGecko", fetchedAt: Date.now() };
    return rateSnapshot();
  } catch (error) {
    logger.warn({ err: error }, "Live USDT/INR rate unavailable");
    if (force && cache.rate) throw ApiError.badRequest("Could not fetch a fresh rate. Showing the last known rate.");
    if (!cache.rate) {
      cache = {
        rate: FALLBACK_INR_PER_USDT,
        at: new Date().toISOString(),
        source: "reference rate",
        fetchedAt: Date.now()
      };
    }
    return rateSnapshot();
  }
}
