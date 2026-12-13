import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { handleChatRequest } from "./server/chat-handler.mjs";

const localChatFunction: Plugin = {
  name: "local-chat-function",
  configureServer(server) {
    server.middlewares.use(async (request, response, next) => {
      if (request.url?.split("?")[0] !== "/.netlify/functions/chat") {
        next();
        return;
      }

      const headers = new Headers();
      if (typeof request.headers.origin === "string") headers.set("origin", request.headers.origin);
      if (typeof request.headers["content-type"] === "string") {
        headers.set("content-type", request.headers["content-type"]);
      }
      const url = new URL(request.url, `http://${request.headers.host || "localhost"}`).href;

      try {
        let body: Buffer | undefined;
        if (request.method === "POST") {
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of request) {
            const bytes = Buffer.from(chunk);
            size += bytes.length;
            if (size > 20_000) {
              response.writeHead(413, {
                "Cache-Control": "no-store",
                "Content-Type": "application/json; charset=utf-8",
              });
              response.end(JSON.stringify({ code: "request_too_large" }));
              return;
            }
            chunks.push(bytes);
          }
          body = Buffer.concat(chunks);
        }

        const webRequest = new Request(url, {
          method: request.method,
          headers,
          ...(body ? { body } : {}),
        });
        const result = await handleChatRequest(webRequest, { ip: request.socket.remoteAddress });
        response.statusCode = result.status;
        result.headers.forEach((value, key) => response.setHeader(key, value));
        response.end(Buffer.from(await result.arrayBuffer()));
      } catch (error) {
        next(error);
      }
    });
  },
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  if (env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY) {
    process.env.OPENAI_API_KEY = env.OPENAI_API_KEY;
  }
  if (env.OPENAI_MODEL && !process.env.OPENAI_MODEL) {
    process.env.OPENAI_MODEL = env.OPENAI_MODEL;
  }

  return {
    plugins: [react(), localChatFunction],
  };
});
