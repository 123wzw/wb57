import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { wsClient, entityInterpolator } from '../network/NetworkEngine';
import { GameCanvas } from '../components/game/GameCanvas';
import { COLORS } from '../../shared/constants';

export default function Game() {
  const { roomId } = useParams<{ roomId: string }>();
  const navigate = useNavigate();

  const {
    gameStarted,
    gameFinished,
    resetGame,
    setCurrentRoomId,
    setRaceResults,
  } = useGameStore();

  const [canvasSize, setCanvasSize] = useState({ width: 1200, height: 800 });

  useEffect(() => {
    if (!roomId) {
      navigate('/');
      return;
    }

    if (!gameStarted) {
      navigate(`/room/${roomId}`);
      return;
    }

    const handleRaceResult = (data: any) => {
      setRaceResults(data.results);
    };

    wsClient.on('server:race_result', handleRaceResult);

    const handleRoomState = (data: any) => {
      if (data.room?.status === 'waiting' && gameFinished) {
        setTimeout(() => {
          resetGame();
          entityInterpolator.reset();
          navigate(`/room/${roomId}`);
        }, 5000);
      }
    };

    wsClient.on('server:room_state', handleRoomState);

    return () => {
      wsClient.off('server:race_result');
      wsClient.off('server:room_state');
    };
  }, [roomId, navigate, gameStarted, gameFinished, resetGame, setRaceResults]);

  useEffect(() => {
    const handleResize = () => {
      const maxWidth = Math.min(window.innerWidth - 40, 1400);
      const maxHeight = Math.min(window.innerHeight - 200, 900);
      const aspectRatio = 1200 / 800;

      let width = maxWidth;
      let height = width / aspectRatio;

      if (height > maxHeight) {
        height = maxHeight;
        width = height * aspectRatio;
      }

      setCanvasSize({ width: Math.floor(width), height: Math.floor(height) });
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLeave = () => {
    if (roomId) {
      wsClient.send('client:leave_room', { roomId });
    }
    resetGame();
    entityInterpolator.reset();
    setCurrentRoomId(null);
    navigate('/');
  };

  return (
    <div
      className="min-h-screen p-8"
      style={{
        background: COLORS.BACKGROUND,
      }}
    >
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <button
            onClick={handleLeave}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
            style={{ fontFamily: "'JetBrains Mono', monospace" }}
          >
            <ArrowLeft size={20} />
            退出游戏
          </button>

          <div
            className="text-sm"
            style={{
              color: '#666',
              fontFamily: "'JetBrains Mono', monospace",
            }}
          >
            房间 ID: {roomId}
          </div>
        </div>

        <div className="flex justify-center">
          <div
            className="rounded-xl overflow-hidden"
            style={{
              border: `3px solid ${COLORS.PRIMARY}60`,
              boxShadow: `0 0 50px ${COLORS.PRIMARY}30`,
            }}
          >
            <GameCanvas width={canvasSize.width} height={canvasSize.height} />
          </div>
        </div>
      </div>
    </div>
  );
}
