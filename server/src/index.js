import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import { setupSocket } from './socket/index.js';

const PORT = process.env.PORT || 3001;

// Support multiple origins: comma-separated in CLIENT_URL env var
// e.g. "https://cogamer.vercel.app,http://localhost:5173"
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map(u => u.trim());

const corsOptions = { origin: allowedOrigins, methods: ['GET', 'POST'] };

const app = express();
app.use(cors(corsOptions));
app.use(express.json());

app.get('/health', (_, res) => res.json({ status: 'ok', origins: allowedOrigins }));

const httpServer = createServer(app);
const io = new Server(httpServer, { cors: corsOptions });

setupSocket(io);

httpServer.listen(PORT, () => {
  console.log(`CoGamer server running on port ${PORT}`);
  console.log(`Allowed origins: ${allowedOrigins.join(', ')}`);
});
