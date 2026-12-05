import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

function netlifyFunctionDevPlugin(): Plugin {
  return {
    name: "netlify-function-dev",
    configureServer(server) {
      const env = loadEnv("development", process.cwd(), "");
      for (const [key, val] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = val;
        }
      }

      server.middlewares.use("/.netlify/functions/tutor", async (req, res, next) => {
        try {
          const mod = await server.ssrLoadModule("/netlify/functions/tutor.ts");
          const handler = mod.default as (request: Request) => Promise<Response>;

          const chunks: Buffer[] = [];
          for await (const chunk of req) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const bodyBuffer = Buffer.concat(chunks);
          const url = `http://localhost${req.originalUrl ?? "/.netlify/functions/tutor"}`;
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (typeof v === "string") headers.set(k, v);
            else if (Array.isArray(v)) headers.set(k, v.join(", "));
          }

          const method = req.method ?? "GET";
          const webReq = new Request(url, {
            method,
            headers,
            body: method === "GET" || method === "HEAD" ? undefined : bodyBuffer,
          });

          const webRes = await handler(webReq);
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
  plugins: [react(), tailwindcss(), netlifyFunctionDevPlugin()],
});
