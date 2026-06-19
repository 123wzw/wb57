/**
 * local server entry file, for local development
 */
import { createServer } from 'http';
import app from './app.js';
import { GameWebSocketServer } from './websocket/WebSocketServer.js';

/**
 * start server with port
 */
const PORT = process.env.PORT || 3001;

const server = createServer(app);

new GameWebSocketServer(server);

server.listen(PORT, () => {
  console.log(`Server ready on port ${PORT}`);
  console.log(`WebSocket ready on ws://localhost:${PORT}/ws`);
});

/**
 * close server
 */
process.on('SIGTERM', () => {
  console.log('SIGTERM signal received');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('SIGINT signal received');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

export default app;