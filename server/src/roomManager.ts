import crypto from 'node:crypto';
import { Server } from 'socket.io';
import {
  CreateRoomPayload,
  JoinRoomPayload,
  PendingActionOption,
  RejoinRoomPayload,
  RoomJoinedAck,
  SelfKongOption,
} from '@twmj/shared';
import { MahjongGame } from './gameEngine.js';

export class RoomManager {
  private games = new Map<string, MahjongGame>();
  private socketToRoom = new Map<string, { roomCode: string; seat: number; playerId: string }>();
  private io: Server;

  constructor(io: Server) {
    this.io = io;
  }

  private generateRoomCode(): string {
    let code = '';
    do {
      code = String(Math.floor(1000 + Math.random() * 9000));
    } while (this.games.has(code));
    return code;
  }

  private broadcastRoom(roomCode: string): void {
    const game = this.games.get(roomCode);
    if (!game) return;
    for (let seat = 0; seat < 4; seat++) {
      const p = game.players[seat];
      if (p && !p.isAI && p.socketId) {
        this.io.to(p.socketId).emit('game:state', game.buildClientState(seat));
      }
    }
  }

  createRoom(socketId: string, payload: CreateRoomPayload, ack: (res: RoomJoinedAck) => void): void {
    this.leaveCurrentRoom(socketId);
    const roomCode = this.generateRoomCode();
    const playerId = crypto.randomUUID();
    const game = new MahjongGame(roomCode, payload.settings, () => this.broadcastRoom(roomCode));
    this.games.set(roomCode, game);

    const seat = game.addHumanPlayer({
      id: playerId,
      name: payload.name,
      characterId: payload.characterId,
      socketId,
      isHost: true,
    });

    this.socketToRoom.set(socketId, { roomCode, seat, playerId });
    ack({ ok: true, roomCode, playerId, seat });

    if (payload.singlePlayer) {
      game.startGame();
    } else {
      this.broadcastRoom(roomCode);
    }
  }

  joinRoom(socketId: string, payload: JoinRoomPayload, ack: (res: RoomJoinedAck) => void): void {
    const code = payload.roomCode.trim();
    const game = this.games.get(code);
    if (!game) {
      ack({ ok: false, error: '找不到此房號，請確認是否輸入正確。' });
      return;
    }
    if (game.started && game.phase !== 'lobby') {
      ack({ ok: false, error: '此房間已經開始對戰囉！' });
      return;
    }

    this.leaveCurrentRoom(socketId);
    const playerId = crypto.randomUUID();
    const seat = game.addHumanPlayer({
      id: playerId,
      name: payload.name,
      characterId: payload.characterId,
      socketId,
      isHost: false,
    });

    if (seat === -1) {
      ack({ ok: false, error: '房間已滿（4 人）！' });
      return;
    }

    this.socketToRoom.set(socketId, { roomCode: code, seat, playerId });
    ack({ ok: true, roomCode: code, playerId, seat });
    this.broadcastRoom(code);
  }

  rejoinRoom(socketId: string, payload: RejoinRoomPayload, ack: (res: RoomJoinedAck) => void): void {
    const game = this.games.get(payload.roomCode);
    if (!game) {
      ack({ ok: false, error: '房間已不存在' });
      return;
    }
    const player = game.players.find((p) => p && p.id === payload.playerId && !p.isAI);
    if (!player) {
      ack({ ok: false, error: '找不到玩家紀錄' });
      return;
    }

    player.socketId = socketId;
    player.connected = true;
    this.socketToRoom.set(socketId, { roomCode: game.roomCode, seat: player.seat, playerId: player.id });
    ack({ ok: true, roomCode: game.roomCode, playerId: player.id, seat: player.seat });
    this.broadcastRoom(game.roomCode);
  }

  startGame(socketId: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    const player = game.players[info.seat];
    if (!player || !player.isHost) return;
    game.startGame();
  }

  nextHand(socketId: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game || game.phase !== 'settlement') return;
    game.startNextHand();
  }

  discardTile(socketId: string, tile: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    game.handleDiscard(info.seat, tile);
  }

  respondClaim(socketId: string, action: PendingActionOption | null): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    game.handleClaimResponse(info.seat, action);
  }

  selfHu(socketId: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    game.handleSelfHu(info.seat);
  }

  selfKong(socketId: string, opt: SelfKongOption): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    game.handleSelfKong(info.seat, opt);
  }

  updateProfile(socketId: string, name: string, characterId: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    const game = this.games.get(info.roomCode);
    if (!game) return;
    game.updatePlayerInfo(info.seat, name, characterId);
  }

  leaveCurrentRoom(socketId: string): void {
    const info = this.socketToRoom.get(socketId);
    if (!info) return;
    this.socketToRoom.delete(socketId);

    const game = this.games.get(info.roomCode);
    if (!game) return;

    const p = game.players[info.seat];
    if (p && p.socketId === socketId) {
      p.connected = false;
      p.socketId = null;
    }

    // 若沒有任何真人連線了，清理房間資源
    const anyHumanOnline = game.players.some((pl) => pl && !pl.isAI && pl.connected);
    if (!anyHumanOnline) {
      game.dispose();
      this.games.delete(info.roomCode);
    } else {
      this.broadcastRoom(info.roomCode);
    }
  }

  handleDisconnect(socketId: string): void {
    this.leaveCurrentRoom(socketId);
  }
}
