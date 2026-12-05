import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

function loadDotEnv(): Record<string, string> {
  const envPath = path.resolve(process.cwd(), '.env');
  const vars: Record<string, string> = {};
  if (!fs.existsSync(envPath)) return vars;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    vars[key] = val;
  }
  return vars;
}

async function readRequestBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

function netlifyTutorDevPlugin(): Plugin {
  const devFallbackSecret = 'local-dev-ephemeral-hmac-secret-do-not-use-in-prod';

  return {
    name: 'netlify-tutor-dev-middleware',
    configureServer(server) {
      server.middlewares.use('/.netlify/functions/tutor', async (req, res, next) => {
        try {
          const dotEnv = loadDotEnv();
          const mod = await server.ssrLoadModule('/netlify/functions/tutor.ts');
          const handleTutorRequest = mod.handleTutorRequest as (
            request: Request,
            env: Record<string, string | undefined>,
          ) => Promise<Response>;

          const bodyText =
            req.method === 'POST' || req.method === 'PUT'
              ? await readRequestBody(req)
              : undefined;

          const url = `http://${req.headers.host || 'localhost'}${req.originalUrl || '/.netlify/functions/tutor'}`;
          const webReq = new Request(url, {
            method: req.method || 'GET',
            headers: req.headers as Record<string, string>,
            body: bodyText,
          });

          const env = {
            GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? dotEnv.GEMINI_API_KEY,
            STATE_SECRET:
              process.env.STATE_SECRET ?? dotEnv.STATE_SECRET ?? devFallbackSecret,
            MODEL_NAME: process.env.MODEL_NAME ?? dotEnv.MODEL_NAME,
          };

          const webRes = await handleTutorRequest(webReq, env);
          res.statusCode = webRes.status;
          webRes.headers.forEach((value, key) => {
            res.setHeader(key, value);
          });
          const text = await webRes.text();
          res.end(text);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), netlifyTutorDevPlugin()],
});
