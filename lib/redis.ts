// Server-only. Upstash Redis keeps what the LINE chatbot needs between messages
// and the LINE orders waiting for HQ.
// Works with either set of variable names:
// - Upstash Redis added from the Vercel Marketplace (KV_REST_API_URL / KV_REST_API_TOKEN)
// - an Upstash database you created yourself (UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN)
import { Redis } from '@upstash/redis';

const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL ?? '';
const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN ?? '';

export const hasRedis = Boolean(url && token);
export const redis = new Redis({ url, token });
