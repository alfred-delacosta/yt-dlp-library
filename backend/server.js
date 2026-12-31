import express from 'express';
import '@dotenvx/dotenvx/config';
import helmet from "helmet";
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from "./routes/auth.route.js"
import initializeRoutes from "./routes/initialize.route.js"
import ytdlpRoutes from './routes/yt-dlp.route.js';
import videosRoutes from './routes/videos.route.js';
import mp3Routes from './routes/mp3s.route.js';
import tagsRoutes from './routes/tags.route.js';
import statsRoutes from './routes/stats.route.js';
import watchProgressRoutes from './routes/watchProgress.route.js';
import playlistsRoutes from './routes/playlists.route.js';
import cookieParser from 'cookie-parser';
import { requireMediaAccess } from './middleware/media.middleware.js';
import { ensureAuthSchema } from './db/refreshTokenStore.js';
import { ensureMediaSchema } from './db/ensureMediaSchema.js';

//#region Initializations
const app = express();
const env = process.env;
// Comement out below if you are only running locally.
if (env.ENVIRONMENT === 'production') {
    // Explicit worker-src keeps the PWA service worker allowed under CSP.
    app.use(helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          workerSrc: ["'self'"],
        },
      },
    }));
}
app.use(express.json());
//#endregion

//#region Dev Conditions
if (env.ENVIRONMENT === 'development') {
  // Adjust the ip addresses to your machines ip addresses. I use vite so that's where the 5173 port comes from.
    app.use(cors({ origin: ["http://localhost:5173", `http://localhost:${env.PORT}`, /http:\/\/192.168.1.*:5173/, /http:\/\/192.168.1.*:\d\d\d\d/], credentials: true }));
}
//#endregion

app.use(cookieParser())

//#region Global Routes

app.use("/api/auth", authRoutes);
app.use("/api/initialize", initializeRoutes);
app.use("/api/ytdlp", ytdlpRoutes);
app.use("/api/videos", videosRoutes);
app.use("/api/mp3s", mp3Routes);
app.use("/api/tags", tagsRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/watch-progress", watchProgressRoutes);
app.use("/api/playlists", playlistsRoutes);

//#endregion

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use('/media', requireMediaAccess, express.static(path.join(__dirname, 'media')));

//#region Production Conditions
if (process.env.ENVIRONMENT === "production" || process.env.ENVIRONMENT === "local") {
  // To make the node server serve the contents of the dist folder in the frontend/dist
  // Icons and the PWA manifest are plain static files, served before any auth so the install prompt works.
  app.use(express.static(path.join(__dirname, "../frontend/dist"), {
    setHeaders: (res, filePath) => {
      if (path.basename(filePath) === "manifest.json") {
        res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
      }
    },
  }));

  app.all("/*splat/", (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
  });
}

export { app };

export async function startServer() {
  await ensureAuthSchema();
  await ensureMediaSchema();
  const server = app.listen(env.PORT, () => console.log(`Server running on port ${env.PORT}`));
  server.setTimeout(30 * 60 * 1000);
  server.keepAliveTimeout = 30 * 60 * 1000 + 1000;
  server.headersTimeout = 30 * 60 * 1000 + 2000;
  return server;
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  startServer().catch((error) => {
    console.error("Failed to start server", error);
    process.exit(1);
  });
}
//#endregion