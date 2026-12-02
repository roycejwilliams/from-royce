const { onRequest } = require("firebase-functions/v2/https");
const express = require("express");
const cors = require("cors");
const next = require("next");
const postsRouter = require("./src/routes/posts");
const appleMusicRouter = require("./src/routes/apple-music");
const workRouter = require("./src/routes/work");
const { requireOwner } = require("./src/middleware/requireOwner");
const {
  cacheIntent,
  finalCacheControl,
  staticPagesFromManifest,
} = require("./src/lib/cache-policy");

const dev = process.env.NODE_ENV === "development";
const path = require("path");
const dir = dev ? path.resolve(__dirname, "..") : __dirname;
const nextApp = next({ dev, dir });
const handle = nextApp.getRequestHandler();

// Prerendered pages come from the build manifest so a new static page is
// picked up without editing a list. In dev there is no manifest: no caching.
let staticPages = new Set();
if (!dev) {
  try {
    staticPages = staticPagesFromManifest(
      require(path.join(dir, ".next", "server", "pages-manifest.json"))
    );
  } catch (error) {
    console.warn("pages-manifest unavailable, HTML stays uncached:", error.message);
  }
}

const app = express();

// Cache-Control for the Hosting CDN (policy in src/lib/cache-policy.js).
// The intent is set before handlers run so Next and Express keep it unless they
// set their own; the final check runs when headers are written so 4xx/5xx and
// redirects never leave as public.
app.use((req, res, nextMiddleware) => {
  const intent = cacheIntent({
    method: req.method,
    path: req.path,
    headers: req.headers,
    staticPages,
  });
  if (intent) res.setHeader("Cache-Control", intent);
  const writeHead = res.writeHead;
  res.writeHead = function (statusCode, ...rest) {
    const status = typeof statusCode === "number" ? statusCode : res.statusCode;
    const value = finalCacheControl(intent, status, res.getHeader("Cache-Control"));
    if (value !== undefined) {
      res.setHeader("Cache-Control", value);
      // writeHead(status, [reason], headers) headers win over setHeader.
      const headers = rest.find((arg) => arg && typeof arg === "object");
      if (headers && !Array.isArray(headers)) {
        for (const key of Object.keys(headers)) {
          if (key.toLowerCase() === "cache-control") headers[key] = value;
        }
      }
    }
    return writeHead.call(this, statusCode, ...rest);
  };
  nextMiddleware();
});

app.use(cors());
app.use(express.json());

app.use(
  "/api/posts",
  (req, res, next) =>
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method)
      ? requireOwner(req, res, next)
      : next(),
  postsRouter
);
app.use("/api/apple-music", appleMusicRouter);
app.use(
  "/api/work",
  (req, res, next) =>
    ["POST", "PUT", "PATCH", "DELETE"].includes(req.method)
      ? requireOwner(req, res, next)
      : next(),
  workRouter
);

app.all("*", (req, res) => handle(req, res));

const preparePromise = nextApp.prepare();

if (dev) {
  const PORT = process.env.PORT || 5002;
  preparePromise.then(() => {
    app.listen(PORT, () =>
      console.log(`Dev server running on http://localhost:${PORT}`)
    );
  });
}

exports.nextApp = onRequest(
  { region: "us-central1" },
  async (req, res) => {
    await preparePromise;
    app(req, res);
  }
);
