// Server only. On this computer it re-runs the model (using .venv) when data/my_input.json is saved.
import { execFile } from 'child_process';
import { readFile, stat } from 'fs/promises';
import path from 'path';
import { promisify } from 'util';
import bundledInput from '@/data/my_input.json';
import bundledPlan from '@/output/plan.json';

export const INPUT = path.join('data', 'my_input.json');
const PLAN = path.join('output', 'plan.json');

const run = promisify(execFile);
let lastRun = 0; // save time of the input we last ran
let running: Promise<void> | null = null;
let error = '';

const savedAt = async (file: string) => (await stat(file).catch(() => null))?.mtimeMs ?? 0;
const readJson = async (file: string) => {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
};

/** Runs the model if the input file was saved after the current plan was made. */
async function replanIfChanged() {
  const input = await savedAt(INPUT);
  if (!running && input > lastRun && input > (await savedAt(PLAN))) {
    lastRun = input;
    running = run(path.join('.venv', 'bin', 'python'), ['main.py', INPUT], { timeout: 60_000 })
      .then(() => { error = ''; })
      .catch((e) => { error = String(e.stderr || e.message).trim().split('\n').pop() ?? 'unknown error'; })
      .finally(() => { running = null; });
  }
  await running;
}

export async function loadPlan() {
  // Deployed (Vercel): Python isn't run there, so show the data and plan that were uploaded.
  if (process.env.NODE_ENV === 'production') {
    return { plan: bundledPlan, input: bundledInput, version: `v3-${bundledPlan.routes[0]?.id}`, error: '' };
  }
  await replanIfChanged();
  return {
    plan: await readJson(PLAN),
    input: await readJson(INPUT),
    version: `v3-${await savedAt(INPUT)}-${await savedAt(PLAN)}`,
    error,
  };
}
