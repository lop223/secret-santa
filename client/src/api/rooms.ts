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

export interface CreateRoomPayload {
  name: string;
  budget?: string;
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

/* ============================================================================
 * Тимчасово збережені контракти для старих RoomPage та PersonalAssignmentPage
 * (будуть замінені в Issues #17 та #18)
 * ========================================================================== */

/** @deprecated Буде замінено в Issue #17 */
export interface Participant {
  id: string;
  name: string;
  email: string;
  wishlist: string | null;
  createdAt: string;
}

/** @deprecated Буде замінено в Issue #17 */
export interface RoomDetails {
  id: string;
  name: string;
  budget: string | null;
  isDrawn: boolean;
  createdAt: string;
  participants: Participant[];
}

/** @deprecated Буде замінено в Issue #17 */
export interface DrawResult {
  isDrawn: true;
  totalParticipants: number;
  emailsSent: number;
  emailsFailed: number;
}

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

/** @deprecated Буде замінено в Issue #17 */
export interface AddParticipantPayload {
  name: string;
  email: string;
  wishlist?: string;
}

/** @deprecated Буде замінено в Issue #17 */
export function getRoom(roomId: string, adminToken: string): Promise<RoomDetails> {
  return requestJson<RoomDetails>(`/api/rooms/${encodeURIComponent(roomId)}`, {
    headers: { 'x-admin-token': adminToken },
  });
}

/** @deprecated Буде замінено в Issue #17 */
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

/** @deprecated Буде замінено в Issue #17 */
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

/** @deprecated Буде замінено в Issue #17 */
export function drawRoom(roomId: string, adminToken: string): Promise<DrawResult> {
  return requestJson<DrawResult>(`/api/rooms/${encodeURIComponent(roomId)}/draw`, {
    method: 'POST',
    headers: { 'x-admin-token': adminToken },
  });
}

/** @deprecated Буде замінено в Issue #18 */
export function getAssignment(personalToken: string): Promise<PersonalAssignment> {
  return requestJson<PersonalAssignment>(`/api/assignments/${encodeURIComponent(personalToken)}`);
}
