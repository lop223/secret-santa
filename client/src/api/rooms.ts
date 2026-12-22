import { requestJson } from './client';

export type RoomStatus = 'DRAFT' | 'OPEN' | 'DRAWN';
export type ParticipantStatus = 'PENDING' | 'CONFIRMED';

export interface RoomListItem {
  id: string;
  name: string;
  budget: string | null;
  imageUrl: string | null;
  status: RoomStatus;
  role: 'ADMIN' | 'PARTICIPANT';
  isParticipant: boolean;
  myStatus: ParticipantStatus | null;
  participantsCount: number;
  confirmedCount: number;
  createdAt: string;
}

export interface RoomCreated {
  id: string;
  name: string;
  budget: string | null;
  imageUrl: string | null;
  status: RoomStatus;
  createdAt: string;
}

export interface RoomParticipant {
  id: string;
  name: string;
  imageUrl: string | null;
  status: ParticipantStatus;
  isMe: boolean;
  email?: string;
  wishlist?: string | null;
}

export interface RoomDetails {
  id: string;
  name: string;
  budget: string | null;
  imageUrl: string | null;
  status: RoomStatus;
  isAdmin: boolean;
  createdAt: string;
  participants: RoomParticipant[];
}

export interface PublishResult {
  status: 'OPEN';
  totalParticipants: number;
  emailsSent: number;
  emailsFailed: number;
}

export interface DrawResult {
  status: 'DRAWN';
  totalParticipants: number;
  emailsSent: number;
  emailsFailed: number;
}

export interface CreateRoomPayload {
  name: string;
  budget?: string;
}

export interface AddParticipantPayload {
  name: string;
  email: string;
}

export function getRooms(): Promise<RoomListItem[]> {
  return requestJson<RoomListItem[]>('/api/rooms');
}

export function createRoom(payload: CreateRoomPayload): Promise<RoomCreated> {
  return requestJson<RoomCreated>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getRoom(roomId: string): Promise<RoomDetails> {
  return requestJson<RoomDetails>(`/api/rooms/${encodeURIComponent(roomId)}`);
}

export function uploadRoomPhoto(
  roomId: string,
  file: File,
): Promise<{ id: string; imageUrl: string }> {
  const formData = new FormData();
  formData.append('photo', file);

  return requestJson<{ id: string; imageUrl: string }>(
    `/api/rooms/${encodeURIComponent(roomId)}/photo`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function addParticipant(
  roomId: string,
  payload: AddParticipantPayload,
): Promise<RoomParticipant> {
  return requestJson<RoomParticipant>(`/api/rooms/${encodeURIComponent(roomId)}/participants`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function uploadParticipantPhoto(
  roomId: string,
  participantId: string,
  file: File,
): Promise<{ id: string; imageUrl: string }> {
  const formData = new FormData();
  formData.append('photo', file);

  return requestJson<{ id: string; imageUrl: string }>(
    `/api/rooms/${encodeURIComponent(roomId)}/participants/${encodeURIComponent(participantId)}/photo`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export function deleteParticipant(roomId: string, participantId: string): Promise<void> {
  return requestJson<void>(
    `/api/rooms/${encodeURIComponent(roomId)}/participants/${encodeURIComponent(participantId)}`,
    {
      method: 'DELETE',
    },
  );
}

export function publishRoom(roomId: string): Promise<PublishResult> {
  return requestJson<PublishResult>(`/api/rooms/${encodeURIComponent(roomId)}/publish`, {
    method: 'POST',
  });
}

export function updateMyParticipation(
  roomId: string,
  wishlist: string | null,
): Promise<RoomParticipant> {
  return requestJson<RoomParticipant>(`/api/rooms/${encodeURIComponent(roomId)}/my-participation`, {
    method: 'PATCH',
    body: JSON.stringify({ wishlist }),
  });
}

export function drawRoom(roomId: string): Promise<DrawResult> {
  return requestJson<DrawResult>(`/api/rooms/${encodeURIComponent(roomId)}/draw`, {
    method: 'POST',
  });
}

/* ============================================================================
 * Тимчасово збережений контракт для старої PersonalAssignmentPage (до Issue #18)
 * ========================================================================== */

/** @deprecated Буде замінено в Issue #18 */
export interface PersonalAssignment {
  room: {
    name: string;
    budget: string | null;
  };
  participantName: string;
  receiverName: string;
  receiverWishlist: string | null;
}

/** @deprecated Буде замінено в Issue #18 */
export function getAssignment(personalToken: string): Promise<PersonalAssignment> {
  return requestJson<PersonalAssignment>(`/api/assignments/${encodeURIComponent(personalToken)}`);
}
