import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';

const previewRef = 'kngdpjoawcgunuepuabt';
const productionRef = 'najqjxrkxzkkmvhbbtte';

function fail(message) {
  console.error(`Validação Supabase: ${message}`);
  process.exit(1);
}

function getTarget() {
  const environment = process.argv[3];
  if (environment !== 'preview' && environment !== 'production') {
    fail('ambiente deve ser preview ou production.');
  }
  return {
    environment,
    ref: environment === 'preview' ? previewRef : productionRef,
    otherRef: environment === 'preview' ? productionRef : previewRef,
  };
}

function readConfig(environment) {
  try {
    return dotenv.parse(readFileSync(`.vercel/.env.${environment}.local`));
  } catch (error) {
    fail(`não foi possível ler a configuração da Vercel (${error.code || 'erro de leitura'}).`);
  }
}

switch (process.argv[2]) {
  case 'config': {
    const { environment, ref } = getTarget();
    const config = readConfig(environment);
    if (config.VITE_SUPABASE_URL !== `https://${ref}.supabase.co` ||
        config.VITE_SUPABASE_PROJECT_ID !== ref ||
        !config.VITE_SUPABASE_PUBLISHABLE_KEY) {
      fail(`URL, project ID ou chave ${environment} inválidos ou ausentes.`);
    }

    for (const name of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PROJECT_ID', 'VITE_SUPABASE_PUBLISHABLE_KEY']) {
      if (process.env[name] !== undefined && process.env[name] !== config[name]) {
        fail(`${name} no ambiente diverge da configuração ${environment} da Vercel.`);
      }
    }
    console.log(`Supabase alvo: ${environment}`);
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
    console.log('Supabase alvo: preview');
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
    console.log('URL do deploy Preview validada');
    break;
  }
  case 'bundle': {
    const { environment, ref, otherRef } = getTarget();
    const config = readConfig(environment);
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
    if (refs.size !== 1 || !refs.has(`${ref}.supabase.co`) ||
        content.includes(otherRef) ||
        !config.VITE_SUPABASE_PUBLISHABLE_KEY ||
        !content.includes(config.VITE_SUPABASE_PUBLISHABLE_KEY)) {
      fail(`bundle não corresponde exclusivamente ao Supabase ${environment}.`);
    }
    console.log(`Supabase alvo: ${environment}`);
    break;
  }
  default:
    fail('uso: node scripts/check-supabase.mjs config|bundle preview|production, ou database|deployment');
}
