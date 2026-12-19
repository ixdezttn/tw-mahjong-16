import React, { useEffect, useState } from 'react';
import {
  ClientGameState,
  PendingActionOption,
  RoomJoinedAck,
  RoomSettings,
  SelfKongOption,
} from '@twmj/shared';
import { getSocket } from './utils/socket';
import { LobbyScreen } from './components/LobbyScreen';
import { GameTable } from './components/GameTable';
import { RotatePrompt } from './components/RotatePrompt';

export function App() {
  const [connected, setConnected] = useState(false);
  const [gameState, setGameState] = useState<ClientGameState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      // 嘗試斷線自動重連回原本的房間
      const savedRoom = sessionStorage.getItem('twmj_room');
      const savedPlayer = sessionStorage.getItem('twmj_player');
      if (savedRoom && savedPlayer) {
        socket.emit('room:rejoin', { roomCode: savedRoom, playerId: savedPlayer }, (ack: RoomJoinedAck) => {
          if (!ack.ok) {
            sessionStorage.removeItem('twmj_room');
            sessionStorage.removeItem('twmj_player');
          }
        });
      }
    };

    const onDisconnect = () => setConnected(false);
    const onState = (next: ClientGameState) => {
      setGameState(next);
      setError(null);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('game:state', onState);

    if (socket.connected) onConnect();

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('game:state', onState);
    };
  }, []);

  const handleCreateRoom = (payload: {
    name: string;
    characterId: string;
    singlePlayer: boolean;
    settings: Partial<RoomSettings>;
  }) => {
    setError(null);
    getSocket().emit('room:create', payload, (ack: RoomJoinedAck) => {
      if (!ack.ok) {
        setError(ack.error ?? '建立房間失敗');
        return;
      }
      if (ack.roomCode && ack.playerId) {
        sessionStorage.setItem('twmj_room', ack.roomCode);
        sessionStorage.setItem('twmj_player', ack.playerId);
      }
    });
  };

  const handleJoinRoom = (payload: { roomCode: string; name: string; characterId: string }) => {
    setError(null);
    getSocket().emit('room:join', payload, (ack: RoomJoinedAck) => {
      if (!ack.ok) {
        setError(ack.error ?? '加入房間失敗');
        return;
      }
      if (ack.roomCode && ack.playerId) {
        sessionStorage.setItem('twmj_room', ack.roomCode);
        sessionStorage.setItem('twmj_player', ack.playerId);
      }
    });
  };

  const handleLeave = () => {
    getSocket().emit('room:leave');
    sessionStorage.removeItem('twmj_room');
    sessionStorage.removeItem('twmj_player');
    setGameState(null);
  };

  return (
    <>
      <RotatePrompt />
      {!gameState ? (
        <LobbyScreen
          connected={connected}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
        />
      ) : (
        <GameTable
          state={gameState}
          onDiscard={(tile) => getSocket().emit('game:discard', tile)}
          onClaim={(action: PendingActionOption | null) => getSocket().emit('game:claim', action)}
          onSelfHu={() => getSocket().emit('game:selfHu')}
          onSelfKong={(opt: SelfKongOption) => getSocket().emit('game:selfKong', opt)}
          onStartGame={() => getSocket().emit('game:start')}
          onNextHand={() => getSocket().emit('game:nextHand')}
          onLeave={handleLeave}
        />
      )}
    </>
  );
}

export default App;
