// Production build and server against the mock database (stand-in for the Vercel deployment).
// Like Vercel, it is served over HTTPS (self-signed certificate on MOCK_HTTPS_PORT), so the
// Secure session cookie works in every browser, Safari/WebKit included.
import { execSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import { MOCK_DATABASE_URL, MOCK_HTTPS_PORT, MOCK_PORT } from "./mock-env";

const env = { ...process.env, DATABASE_URL: MOCK_DATABASE_URL };
const npx = process.platform === "win32" ? "npx.cmd" : "npx";

if (!process.argv.includes("--no-build")) {
  const build = spawnSync(npx, ["next", "build"], { stdio: "inherit", env, shell: true });
  if (build.status !== 0) process.exit(build.status ?? 1);
}

const next = spawn(npx, ["next", "start", "-p", String(MOCK_PORT)], {
  stdio: "inherit",
  env,
  shell: true,
});
next.on("exit", (code) => process.exit(code ?? 0));

// Self-signed certificate for localhost (requires openssl, included with Git for Windows).
const certDir = "tmp/mock-cert";
if (!existsSync(`${certDir}/cert.pem`)) {
  mkdirSync(certDir, { recursive: true });
  execSync(
    `openssl req -x509 -newkey rsa:2048 -nodes -days 30 -subj "/CN=localhost" ` +
      `-keyout ${certDir}/key.pem -out ${certDir}/cert.pem`,
    { stdio: "ignore" },
  );
}

// HTTPS front door that forwards to `next start`, keeping the Host header (Origin checks).
https
  .createServer(
    { key: readFileSync(`${certDir}/key.pem`), cert: readFileSync(`${certDir}/cert.pem`) },
    (req, res) => {
      const upstream = http.request(
        {
          host: "127.0.0.1",
          port: MOCK_PORT,
          path: req.url,
          method: req.method,
          headers: { ...req.headers, "x-forwarded-proto": "https" },
        },
        (up) => {
          res.writeHead(up.statusCode ?? 502, up.headers);
          up.pipe(res);
        },
      );
      upstream.on("error", () => {
        res.writeHead(502);
        res.end("Mock server is starting…");
      });
      req.pipe(upstream);
    },
  )
  .listen(MOCK_HTTPS_PORT, () =>
    console.log(`Mock production: https://localhost:${MOCK_HTTPS_PORT} (self-signed certificate)`),
  );
