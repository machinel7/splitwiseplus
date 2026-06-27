'use client';

import { useEffect, useRef, useCallback } from 'react';
import { getSocket } from '../lib/socket';
import type { Socket } from 'socket.io-client';

export enum SocketEvent {
  JOIN_GROUP = 'join_group',
  LEAVE_GROUP = 'leave_group',
  EXPENSE_CREATED = 'expense_created',
  EXPENSE_UPDATED = 'expense_updated',
  EXPENSE_DELETED = 'expense_deleted',
  SETTLEMENT_CREATED = 'settlement_created',
  MEMBER_JOINED = 'member_joined',
  ONLINE_USERS = 'online_users',
}

export function useSocket(groupId?: string) {
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    const socket = getSocket();
    socketRef.current = socket;

    if (!socket.connected) socket.connect();

    if (groupId) {
      socket.emit(SocketEvent.JOIN_GROUP, { groupId });
    }

    return () => {
      if (groupId) {
        socket.emit(SocketEvent.LEAVE_GROUP, { groupId });
      }
    };
  }, [groupId]);

  const on = useCallback(<T>(event: SocketEvent, handler: (data: T) => void) => {
    const socket = getSocket();
    socket.on(event, handler);
    return () => { socket.off(event, handler); };
  }, []);

  const emit = useCallback((event: SocketEvent, data: unknown) => {
    getSocket().emit(event, data);
  }, []);

  return { on, emit };
}
