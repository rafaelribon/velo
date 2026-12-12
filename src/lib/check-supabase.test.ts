import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const script = path.resolve('scripts/check-supabase.mjs');
const preview = 'kngdpjoawcgunuepuabt';
const production = 'najqjxrkxzkkmvhbbtte';
const directories: string[] = [];

function workspace() {
  const dir = mkdtempSync(path.join(tmpdir(), 'velo-preview-check-'));
  directories.push(dir);
  return dir;
}

function run(dir: string, mode: string, variables: Record<string, string> = {}, environment?: string) {
  const env = { ...process.env };
  for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
    delete env[name];
  }
  return spawnSync(process.execPath, [script, mode, ...(environment ? [environment] : [])], { cwd: dir, env: { ...env, ...variables }, encoding: 'utf8' });
}

function config(dir: string, ref = preview, environment = 'preview') {
  mkdirSync(path.join(dir, '.vercel'), { recursive: true });
  writeFileSync(path.join(dir, `.vercel/.env.${environment}.local`),
    `VITE_SUPABASE_URL=https://${ref}.supabase.co\nVITE_SUPABASE_PROJECT_ID=${ref}\nVITE_SUPABASE_PUBLISHABLE_KEY=test-key\n`);
}

afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true });
});

describe('Preview pipeline guards', () => {
  it('accepts Preview configuration and rejects Production', () => {
    const dir = workspace();
    config(dir);
    expect(run(dir, 'config', {}, 'preview').status).toBe(0);
    expect(run(dir, 'config', { VITE_SUPABASE_URL: `https://${production}.supabase.co` }, 'preview').status).not.toBe(0);
    config(dir, production);
    expect(run(dir, 'config', {}, 'preview').status).not.toBe(0);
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
    expect(run(dir, 'bundle', {}, 'preview').status).toBe(0);
    writeFileSync(file, `https://${preview}.supabase.co test-key https://${production}.supabase.co`);
    expect(run(dir, 'bundle', {}, 'preview').status).not.toBe(0);
  });
});

describe('Production pipeline guards', () => {
  it('accepts Production configuration and rejects Preview or environment overrides', () => {
    const dir = workspace();
    config(dir, production, 'production');
    expect(run(dir, 'config', {}, 'production').status).toBe(0);
    expect(run(dir, 'config', { VITE_SUPABASE_URL: `https://${preview}.supabase.co` }, 'production').status).not.toBe(0);
    config(dir, preview, 'production');
    expect(run(dir, 'config', {}, 'production').status).not.toBe(0);
  });

  it('rejects a Production bundle containing Preview or the wrong key', () => {
    const dir = workspace();
    config(dir, production, 'production');
    const assets = path.join(dir, '.vercel/output/static/assets');
    mkdirSync(assets, { recursive: true });
    const file = path.join(assets, 'app.js');
    writeFileSync(file, `https://${production}.supabase.co test-key`);
    expect(run(dir, 'bundle', {}, 'production').status).toBe(0);
    writeFileSync(file, `https://${production}.supabase.co test-key https://${preview}.supabase.co`);
    expect(run(dir, 'bundle', {}, 'production').status).not.toBe(0);
    writeFileSync(file, `https://${production}.supabase.co wrong-key`);
    expect(run(dir, 'bundle', {}, 'production').status).not.toBe(0);
  });

  it('requires an explicit environment', () => {
    const dir = workspace();
    config(dir);
    expect(run(dir, 'config').status).not.toBe(0);
    expect(run(dir, 'bundle', {}, 'other').status).not.toBe(0);
  });
});
