import { requestJson } from './client';

export interface CreatedRoom {
  id: string;
  name: string;
  budget: string | null;
  isDrawn: boolean;
  adminToken: string;
  createdAt: string;
}

export interface Participant {
  id: string;
  name: string;
  email: string;
  wishlist: string | null;
  createdAt: string;
}

export interface RoomDetails {
  id: string;
  name: string;
  budget: string | null;
  isDrawn: boolean;
  createdAt: string;
  participants: Participant[];
}

export interface DrawResult {
  isDrawn: true;
  totalParticipants: number;
  emailsSent: number;
  emailsFailed: number;
}

export interface PersonalAssignment {
  room: {
    name: string;
    budget: string | null;
  };
  participantName: string;
  receiverName: string;
  receiverWishlist: string | null;
}

export interface CreateRoomPayload {
  name: string;
  budget?: string;
}

export interface AddParticipantPayload {
  name: string;
  email: string;
  wishlist?: string;
}

export function createRoom(payload: CreateRoomPayload): Promise<CreatedRoom> {
  return requestJson<CreatedRoom>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getRoom(roomId: string, adminToken: string): Promise<RoomDetails> {
  return requestJson<RoomDetails>(`/api/rooms/${encodeURIComponent(roomId)}`, {
    headers: { 'x-admin-token': adminToken },
  });
}

export function addParticipant(
  roomId: string,
  adminToken: string,
  payload: AddParticipantPayload,
): Promise<Participant> {
  return requestJson<Participant>(`/api/rooms/${encodeURIComponent(roomId)}/participants`, {
    method: 'POST',
    headers: { 'x-admin-token': adminToken },
    body: JSON.stringify(payload),
  });
}

export function deleteParticipant(
  roomId: string,
  adminToken: string,
  participantId: string,
): Promise<void> {
  return requestJson<void>(
    `/api/rooms/${encodeURIComponent(roomId)}/participants/${encodeURIComponent(participantId)}`,
    {
      method: 'DELETE',
      headers: { 'x-admin-token': adminToken },
    },
  );
}

export function drawRoom(roomId: string, adminToken: string): Promise<DrawResult> {
  return requestJson<DrawResult>(`/api/rooms/${encodeURIComponent(roomId)}/draw`, {
    method: 'POST',
    headers: { 'x-admin-token': adminToken },
  });
}

export function getAssignment(personalToken: string): Promise<PersonalAssignment> {
  return requestJson<PersonalAssignment>(`/api/assignments/${encodeURIComponent(personalToken)}`);
}
