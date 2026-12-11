import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const script = path.resolve('scripts/check-preview.mjs');
const preview = 'kngdpjoawcgunuepuabt';
const production = 'najqjxrkxzkkmvhbbtte';
const directories: string[] = [];

function workspace() {
  const dir = mkdtempSync(path.join(tmpdir(), 'velo-preview-check-'));
  directories.push(dir);
  return dir;
}

function run(dir: string, mode: string, variables: Record<string, string> = {}) {
  const env = { ...process.env };
  for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
    delete env[name];
  }
  return spawnSync(process.execPath, [script, mode], { cwd: dir, env: { ...env, ...variables }, encoding: 'utf8' });
}

function config(dir: string, ref = preview) {
  mkdirSync(path.join(dir, '.vercel'), { recursive: true });
  writeFileSync(path.join(dir, '.vercel/.env.preview.local'),
    `VITE_SUPABASE_URL=https://${ref}.supabase.co\nVITE_SUPABASE_PROJECT_ID=${ref}\nVITE_SUPABASE_PUBLISHABLE_KEY=test-key\n`);
}

afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true });
});

describe('Preview pipeline guards', () => {
  it('accepts Preview configuration and rejects Production', () => {
    const dir = workspace();
    config(dir);
    expect(run(dir, 'config').status).toBe(0);
    expect(run(dir, 'config', { VITE_SUPABASE_URL: `https://${production}.supabase.co` }).status).not.toBe(0);
    config(dir, production);
    expect(run(dir, 'config').status).not.toBe(0);
  });

  it('rejects missing and Production database URLs', () => {
    const dir = workspace();
    expect(run(dir, 'database', { DATABASE_URL: '' }).status).not.toBe(0);
    expect(run(dir, 'database', { DATABASE_URL: `postgres://postgres:secret@db.${production}.supabase.co/postgres` }).status).not.toBe(0);
    expect(run(dir, 'database', { DATABASE_URL: `postgres://postgres.${preview}:secret@aws-0-us-east-2.pooler.supabase.com/postgres` }).status).toBe(0);
  });

  it('requires an HTTPS Vercel deploy URL for E2E tests', () => {
    const dir = workspace();
    expect(run(dir, 'deployment', { BASE_URL: '' }).status).not.toBe(0);
    expect(run(dir, 'deployment', { BASE_URL: 'http://localhost:5173' }).status).not.toBe(0);
    expect(run(dir, 'deployment', { BASE_URL: 'https://velo-preview.vercel.app' }).status).toBe(0);
  });

  it('rejects a bundle containing Production as well as Preview', () => {
    const dir = workspace();
    config(dir);
    const assets = path.join(dir, '.vercel/output/static/assets');
    mkdirSync(assets, { recursive: true });
    const file = path.join(assets, 'app.js');
    writeFileSync(file, `https://${preview}.supabase.co test-key`);
    expect(run(dir, 'bundle').status).toBe(0);
    writeFileSync(file, `https://${preview}.supabase.co test-key https://${production}.supabase.co`);
    expect(run(dir, 'bundle').status).not.toBe(0);
  });
});
