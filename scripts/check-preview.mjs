import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const previewRef = 'kngdpjoawcgunuepuabt';
const productionRef = 'najqjxrkxzkkmvhbbtte';
const previewUrl = `https://${previewRef}.supabase.co`;

function fail(message) {
  console.error(`Validação Preview: ${message}`);
  process.exit(1);
}

switch (process.argv[2]) {
  case 'config': {
    let config;
    try {
      config = dotenv.parse(readFileSync('.vercel/.env.preview.local'));
    } catch (error) {
      fail(`não foi possível ler a configuração da Vercel (${error.code || 'erro de leitura'}).`);
    }

    if (config.VITE_SUPABASE_URL !== previewUrl ||
        config.VITE_SUPABASE_PROJECT_ID !== previewRef ||
        !config.VITE_SUPABASE_PUBLISHABLE_KEY) {
      fail('URL, project ID ou chave Preview inválidos ou ausentes.');
    }

    for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
      if (process.env[name] !== undefined && process.env[name] !== config[name]) {
        fail(`${name} no ambiente diverge da configuração Preview da Vercel.`);
      }
    }
    break;
  }
  case 'database': {
    let url;
    try {
      url = new URL(process.env.DATABASE_URL);
    } catch {
      fail('DATABASE_URL ausente ou inválida.');
    }

    const direct = url.hostname === `db.${previewRef}.supabase.co`;
    const pooler = url.hostname.endsWith('.pooler.supabase.com') &&
      url.username === `postgres.${previewRef}`;
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || (!direct && !pooler)) {
      fail('DATABASE_URL não identifica o banco Preview.');
    }
    break;
  }
  case 'deployment': {
    let url;
    try {
      url = new URL(process.env.BASE_URL);
    } catch {
      fail('URL do deploy Preview ausente ou inválida.');
    }
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.vercel.app') ||
        url.username || url.password || url.port) {
      fail('URL do deploy Preview não é válida para a Vercel.');
    }
    break;
  }
  case 'bundle': {
    let config;
    try {
      config = dotenv.parse(readFileSync('.vercel/.env.preview.local'));
    } catch (error) {
      fail(`não foi possível ler a configuração da Vercel (${error.code || 'erro de leitura'}).`);
    }
    const files = [];
    function collect(directory) {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const name = path.join(directory, entry.name);
        if (entry.isDirectory()) collect(name);
        else if (/\.(js|html)$/.test(entry.name)) files.push(name);
      }
    }
    try {
      collect('.vercel/output/static');
    } catch (error) {
      fail(`não foi possível ler o bundle (${error.code || 'erro de leitura'}).`);
    }
    const content = files.map(file => readFileSync(file, 'utf8')).join('\n');
    const refs = new Set(content.match(/[a-z]{20}\.supabase\.co/g) || []);
    if (refs.size !== 1 || !refs.has(`${previewRef}.supabase.co`) ||
        content.includes(productionRef) ||
        !config.VITE_SUPABASE_PUBLISHABLE_KEY ||
        !content.includes(config.VITE_SUPABASE_PUBLISHABLE_KEY)) {
      fail('bundle não corresponde exclusivamente ao Supabase Preview.');
    }
    break;
  }
  default:
    fail('uso: node scripts/check-preview.mjs config|database|deployment|bundle');
}

console.log('Supabase alvo: Preview');
