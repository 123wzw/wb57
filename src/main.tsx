import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { wsClient } from './network/NetworkEngine';
import { useGameStore } from './store/useGameStore';


function WebSocketInitializer() {
  const {
    setConnected,
    setPing,
    setPlayerId,
    setRooms,
  } = useGameStore();

  useEffect(() => {
    const initWS = async () => {
      try {
        await wsClient.connect();
        setConnected(true);

        wsClient.on('server:player_id', (data: { playerId: string }) => {
          setPlayerId(data.playerId);
        });

        wsClient.on('server:room_list', (data: { rooms: any[] }) => {
          setRooms(data.rooms);
        });

        wsClient.on('server:ping', (data: { timestamp: number }) => {
          const ping = Date.now() - data.timestamp;
          setPing(ping);
          wsClient.send('client:pong', { timestamp: data.timestamp });
        });

        wsClient.on('connected', () => {
          setConnected(true);
        });

        wsClient.on('disconnected', () => {
          setConnected(false);
        });

        wsClient.on('error', (data: { message: string }) => {
          console.error('WebSocket error:', data.message);
        });
      } catch (e) {
        console.error('Failed to connect to WebSocket:', e);
        setConnected(false);
      }
    };

    initWS();

    return () => {
      wsClient.disconnect();
    };
  }, [setConnected, setPing, setPlayerId, setRooms]);

  return null;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <WebSocketInitializer />
    <App />
  </StrictMode>,
);
