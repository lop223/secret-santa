import {
  Camera,
  CheckCircle2,
  Clock,
  Crown,
  Gift,
  Lock,
  Send,
  Shuffle,
  Sparkles,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import {
  addParticipant,
  deleteParticipant,
  drawRoom,
  getRoom,
  publishRoom,
  updateMyParticipation,
  uploadParticipantPhoto,
  uploadRoomPhoto,
  type DrawResult,
  type PublishResult,
  type RoomDetails,
  type RoomStatus,
} from '../api/rooms';
import { validateImageFile } from '../lib/imageValidation';
import { addParticipantSchema, myParticipationSchema } from '../schemas/participant.schema';

const MIN_PARTICIPANTS = 3;

const ROOM_STATUS_BADGE: Record<RoomStatus, { label: string; className: string }> = {
  DRAFT: {
    label: 'Чернетка',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  OPEN: {
    label: 'Відкрита',
    className: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  DRAWN: {
    label: 'Завершена',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
};

interface ParticipantFieldErrors {
  name?: string;
  email?: string;
  photo?: string;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function RoomView({ roomId }: { roomId: string }) {
  const [room, setRoom] = useState<RoomDetails | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Фото кімнати
  const [isUploadingRoomPhoto, setIsUploadingRoomPhoto] = useState(false);

  // Форма додавання учасника (лише адмін у DRAFT)
  const [participantName, setParticipantName] = useState('');
  const [participantEmail, setParticipantEmail] = useState('');
  const [participantPhoto, setParticipantPhoto] = useState<File | null>(null);
  const [fieldErrors, setFieldErrors] = useState<ParticipantFieldErrors>({});
  const [addError, setAddError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  // Керування учасниками та кімнатою
  const [uploadingParticipantId, setUploadingParticipantId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Публікація та розподіл
  const [confirmAction, setConfirmAction] = useState<'publish' | 'draw' | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<PublishResult | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [drawResult, setDrawResult] = useState<DrawResult | null>(null);

  // Форма власного побажання і підтвердження участі
  const [wishlistInput, setWishlistInput] = useState('');
  const [wishlistError, setWishlistError] = useState<string | null>(null);
  const [wishlistSavedMessage, setWishlistSavedMessage] = useState<string | null>(null);
  const [isSavingParticipation, setIsSavingParticipation] = useState(false);

  useEffect(() => {
    let cancelled = false;

    getRoom(roomId)
      .then((data) => {
        if (cancelled) return;
        setRoom(data);
        setLoadError(null);
        const me = data.participants.find((p) => p.isMe);
        setWishlistInput(me?.wishlist ?? '');
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError) {
          if (err.status === 403) {
            setLoadError('У вас немає доступу до цієї кімнати.');
          } else if (err.status === 404) {
            setLoadError('Кімнату не знайдено.');
          } else {
            setLoadError(err.message);
          }
        } else {
          setLoadError('Не вдалося завантажити дані кімнати.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [roomId]);

  if (loadError) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Не вдалося відкрити кімнату</h1>
        <div
          role="alert"
          className="mt-4 mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {loadError}
        </div>
        <Link
          to="/rooms"
          className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
        >
          До списку кімнат
        </Link>
      </section>
    );
  }

  if (!room) {
    return (
      <section className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <p className="text-sm text-slate-600">Завантаження кімнати...</p>
      </section>
    );
  }

  const statusMeta = ROOM_STATUS_BADGE[room.status];
  const myParticipant = room.participants.find((p) => p.isMe) ?? null;
  const confirmedCount = room.participants.filter((p) => p.status === 'CONFIRMED').length;
  const allConfirmed =
    room.participants.length >= MIN_PARTICIPANTS && confirmedCount === room.participants.length;

  const canPublish = room.status === 'DRAFT' && room.participants.length >= MIN_PARTICIPANTS;
  const canDraw = room.status === 'OPEN' && allConfirmed;

  async function handleRoomPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !room) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setActionError(validationError);
      return;
    }

    setActionError(null);
    setIsUploadingRoomPhoto(true);
    try {
      const updated = await uploadRoomPhoto(room.id, file);
      setRoom((prev) => (prev ? { ...prev, imageUrl: updated.imageUrl } : prev));
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Не вдалося завантажити фото кімнати.',
      );
    } finally {
      setIsUploadingRoomPhoto(false);
    }
  }

  function handleNewParticipantPhotoChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setParticipantPhoto(null);
      setFieldErrors((prev) => ({ ...prev, photo: undefined }));
      return;
    }

    const validationError = validateImageFile(file);
    if (validationError) {
      setParticipantPhoto(null);
      setFieldErrors((prev) => ({ ...prev, photo: validationError }));
      return;
    }

    setParticipantPhoto(file);
    setFieldErrors((prev) => ({ ...prev, photo: undefined }));
  }

  async function handleAddParticipant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room) return;

    setAddError(null);
    setActionError(null);

    const parsed = addParticipantSchema.safeParse({
      name: participantName,
      email: participantEmail,
    });

    if (!parsed.success) {
      const nextErrors: ParticipantFieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name' && !nextErrors.name) nextErrors.name = issue.message;
        if (field === 'email' && !nextErrors.email) nextErrors.email = issue.message;
      }
      setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
      return;
    }

    setFieldErrors({});
    setIsAdding(true);

    try {
      let created = await addParticipant(room.id, parsed.data);

      if (participantPhoto) {
        try {
          const photoRes = await uploadParticipantPhoto(room.id, created.id, participantPhoto);
          created = { ...created, imageUrl: photoRes.imageUrl };
        } catch {
          setActionError(
            `Учасника ${created.name} додано, але не вдалося завантажити його фото. Ви можете спробувати ще раз на картці учасника.`,
          );
        }
      }

      setRoom((prev) => (prev ? { ...prev, participants: [...prev.participants, created] } : prev));
      if (created.isMe) {
        setWishlistInput(created.wishlist ?? '');
      }
      setParticipantName('');
      setParticipantEmail('');
      setParticipantPhoto(null);
    } catch (err) {
      setAddError(
        err instanceof ApiError ? err.message : 'Не вдалося додати учасника. Спробуйте ще раз.',
      );
    } finally {
      setIsAdding(false);
    }
  }

  async function handleUploadParticipantPhoto(
    participantId: string,
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !room) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setActionError(validationError);
      return;
    }

    setActionError(null);
    setUploadingParticipantId(participantId);
    try {
      const updated = await uploadParticipantPhoto(room.id, participantId, file);
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              participants: prev.participants.map((p) =>
                p.id === participantId ? { ...p, imageUrl: updated.imageUrl } : p,
              ),
            }
          : prev,
      );
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : 'Не вдалося завантажити фото учасника.',
      );
    } finally {
      setUploadingParticipantId(null);
    }
  }

  async function handleDeleteParticipant(participantId: string) {
    if (!room) return;

    setActionError(null);
    setDeletingId(participantId);

    try {
      await deleteParticipant(room.id, participantId);
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              participants: prev.participants.filter((p) => p.id !== participantId),
            }
          : prev,
      );
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Не вдалося видалити учасника.');
    } finally {
      setDeletingId(null);
    }
  }

  async function handleConfirmPublish() {
    if (!room) return;
    setActionError(null);
    setIsPublishing(true);

    try {
      const result = await publishRoom(room.id);
      setPublishResult(result);
      setRoom((prev) => (prev ? { ...prev, status: 'OPEN' } : prev));
      setConfirmAction(null);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Не вдалося опублікувати кімнату.');
    } finally {
      setIsPublishing(false);
    }
  }

  async function handleConfirmDraw() {
    if (!room) return;
    setActionError(null);
    setIsDrawing(true);

    try {
      const result = await drawRoom(room.id);
      setDrawResult(result);
      setRoom((prev) => (prev ? { ...prev, status: 'DRAWN' } : prev));
      setConfirmAction(null);
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Не вдалося запустити розподіл.');
    } finally {
      setIsDrawing(false);
    }
  }

  async function handleSaveMyParticipation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room || !myParticipant) return;

    setWishlistError(null);
    setWishlistSavedMessage(null);

    const parsed = myParticipationSchema.safeParse({ wishlist: wishlistInput });
    if (!parsed.success) {
      setWishlistError(parsed.error.issues[0]?.message ?? 'Некоректне побажання');
      return;
    }

    setIsSavingParticipation(true);
    try {
      const updated = await updateMyParticipation(room.id, parsed.data.wishlist);
      setRoom((prev) =>
        prev
          ? {
              ...prev,
              participants: prev.participants.map((p) => (p.id === updated.id ? updated : p)),
            }
          : prev,
      );
      setWishlistInput(updated.wishlist ?? '');
      setWishlistSavedMessage(
        myParticipant.status === 'PENDING' ? 'Участь підтверджено!' : 'Ваше побажання оновлено!',
      );
    } catch (err) {
      setWishlistError(
        err instanceof ApiError ? err.message : 'Не вдалося зберегти ваші дані участі.',
      );
    } finally {
      setIsSavingParticipation(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      {/* Шапка кімнати з фото */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="relative h-48 w-full bg-gradient-to-br from-red-50 via-rose-50 to-amber-50 sm:h-56">
          {room.imageUrl ? (
            <img src={room.imageUrl} alt={room.name} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-red-300">
              <Gift className="h-14 w-14" aria-hidden="true" />
            </div>
          )}

          {room.isAdmin && room.status !== 'DRAWN' && (
            <label
              htmlFor="room-cover-upload"
              className="absolute right-4 bottom-4 inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur hover:bg-white"
            >
              <Camera className="h-4 w-4 text-slate-600" aria-hidden="true" />
              <span>
                {isUploadingRoomPhoto
                  ? 'Завантаження...'
                  : room.imageUrl
                    ? 'Змінити фото кімнати'
                    : 'Додати фото кімнати'}
              </span>
              <input
                id="room-cover-upload"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                disabled={isUploadingRoomPhoto}
                onChange={handleRoomPhotoChange}
              />
            </label>
          )}
        </div>

        <div className="p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{room.name}</h1>
              <p className="mt-1 text-slate-600">
                {room.budget ? `Бюджет подарунка: ${room.budget}` : 'Бюджет не обмежено'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {room.isAdmin && (
                <span className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-800">
                  <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Адмін</span>
                </span>
              )}
              {myParticipant && (
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                  Учасник
                </span>
              )}
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.className}`}
              >
                {statusMeta.label}
              </span>
            </div>
          </div>

          {/* Дві ключові дії адміна: Опублікувати та Почати розподіл */}
          {room.isAdmin && room.status !== 'DRAWN' && (
            <div className="mt-6 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center gap-3">
                {room.status === 'DRAFT' && (
                  <button
                    type="button"
                    disabled={!canPublish || isPublishing || isDrawing}
                    onClick={() => setConfirmAction('publish')}
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    <span>Опублікувати кімнату</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!canDraw || isDrawing || isPublishing}
                  onClick={() => setConfirmAction('draw')}
                  className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Shuffle className="h-4 w-4" aria-hidden="true" />
                  <span>Почати розподіл</span>
                </button>
              </div>

              {room.status === 'DRAFT' && (
                <p className="mt-2.5 text-sm text-slate-600">
                  {room.participants.length < MIN_PARTICIPANTS
                    ? `Додайте мінімум ${MIN_PARTICIPANTS} учасники, щоб опублікувати кімнату (зараз: ${room.participants.length}).`
                    : 'Натисніть «Опублікувати кімнату», щоб розіслати запрошення. Почати розподіл можна буде після підтвердження всіх учасників.'}
                </p>
              )}

              {room.status === 'OPEN' && !allConfirmed && (
                <p className="mt-2.5 text-sm text-slate-600">
                  {room.participants.length < MIN_PARTICIPANTS
                    ? `Для запуску розподілу потрібно мінімум ${MIN_PARTICIPANTS} учасники.`
                    : `Очікуємо підтвердження від усіх учасників (${confirmedCount}/${room.participants.length}), перш ніж почати розподіл.`}
                </p>
              )}

              {confirmAction === 'publish' && (
                <div
                  role="dialog"
                  aria-label="Підтвердження публікації кімнати"
                  className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                >
                  <strong>Опублікувати кімнату зараз?</strong>
                  <p className="mt-1">
                    Усім доданим учасникам на пошту прийдуть запрошення з посиланням на кімнату.
                    Після публікації додавати нових учасників буде неможливо (лише видаляти).
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={handleConfirmPublish}
                      className="rounded-xl bg-slate-900 px-4 py-2 font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isPublishing ? 'Публікація...' : 'Так, опублікувати'}
                    </button>
                    <button
                      type="button"
                      disabled={isPublishing}
                      onClick={() => setConfirmAction(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Скасувати
                    </button>
                  </div>
                </div>
              )}

              {confirmAction === 'draw' && (
                <div
                  role="dialog"
                  aria-label="Підтвердження розподілу"
                  className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
                >
                  <strong>Почати розподіл зараз?</strong>
                  <p className="mt-1">
                    Ця дія незворотна: система таємно сформує пари й надішле кожному учаснику
                    посилання на його персональну сторінку.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      disabled={isDrawing}
                      onClick={handleConfirmDraw}
                      className="rounded-xl bg-red-700 px-4 py-2 font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                    >
                      {isDrawing ? 'Розподіл...' : 'Так, почати розподіл'}
                    </button>
                    <button
                      type="button"
                      disabled={isDrawing}
                      onClick={() => setConfirmAction(null)}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Скасувати
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {publishResult && room.status === 'OPEN' && (
            <div
              role="status"
              className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800"
            >
              <strong>Кімнату опубліковано!</strong> Надіслано запрошень: {publishResult.emailsSent}{' '}
              із {publishResult.totalParticipants}.
            </div>
          )}
        </div>
      </section>

      {/* Статус завершеного розподілу */}
      {room.status === 'DRAWN' && (
        <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900">
          <div role="status" className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <strong className="flex items-center gap-2 text-base">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
                <span>Розподіл завершено! Листи надіслано учасникам.</span>
              </strong>
              {drawResult && (
                <p className="text-sm">
                  Надіслано листів: {drawResult.emailsSent} із {drawResult.totalParticipants}.
                  {drawResult.emailsFailed > 0 && ` Помилок відправки: ${drawResult.emailsFailed}.`}
                </p>
              )}
              <p className="text-sm text-emerald-800">
                Імена підопічних приховані на сторінці кімнати, щоб зберегти інтригу.
              </p>
            </div>

            {myParticipant && (
              <Link
                to="/my-assignments"
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
              >
                <span>Дізнатися свого підопічного</span>
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Форма додавання учасників (лише адмін і тільки в статусі DRAFT) */}
      {room.isAdmin && room.status === 'DRAFT' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900">
            <UserPlus className="h-5 w-5 text-red-700" aria-hidden="true" />
            <span>Додати учасника</span>
          </h2>
          <p className="mt-1 mb-5 text-sm text-slate-600">
            Вкажіть імʼя, email та за бажанням завантажте фото учасника. Побажання учасник заповнить
            самостійно після публікації.
          </p>

          {addError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {addError}
            </div>
          )}

          <form onSubmit={handleAddParticipant} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="participant-name"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Імʼя *
                </label>
                <input
                  id="participant-name"
                  type="text"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                  placeholder="Наприклад: Олег"
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.name)}
                  disabled={isAdding}
                />
                {fieldErrors.name && (
                  <p role="alert" className="mt-1.5 text-sm text-red-600">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="participant-email"
                  className="mb-1.5 block text-sm font-semibold text-slate-800"
                >
                  Email *
                </label>
                <input
                  id="participant-email"
                  type="email"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none aria-[invalid=true]:border-red-500"
                  placeholder="oleg@example.com"
                  value={participantEmail}
                  onChange={(e) => setParticipantEmail(e.target.value)}
                  aria-invalid={Boolean(fieldErrors.email)}
                  disabled={isAdding}
                />
                {fieldErrors.email && (
                  <p role="alert" className="mt-1.5 text-sm text-red-600">
                    {fieldErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="new-participant-photo"
                className="mb-1.5 block text-sm font-semibold text-slate-800"
              >
                Фото учасника (необовʼязково)
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <label
                  htmlFor="new-participant-photo"
                  className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  <Camera className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>{participantPhoto ? participantPhoto.name : 'Вибрати фото'}</span>
                  <input
                    id="new-participant-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleNewParticipantPhotoChange}
                    disabled={isAdding}
                    className="sr-only"
                  />
                </label>
              </div>
              {fieldErrors.photo && (
                <p role="alert" className="mt-1.5 text-sm text-red-600">
                  {fieldErrors.photo}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isAdding}
              className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 hover:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isAdding ? 'Додавання...' : 'Додати учасника'}
            </button>
          </form>
        </section>
      )}

      {/* Список учасників */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-900">
            Учасники ({room.participants.length})
          </h2>
          {room.status !== 'DRAFT' && (
            <span className="text-sm text-slate-600">
              Підтвердили участь: {confirmedCount} з {room.participants.length}
            </span>
          )}
        </div>

        {actionError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {actionError}
          </div>
        )}

        {room.participants.length === 0 ? (
          <p className="text-sm text-slate-600">
            Поки що немає жодного учасника. Додайте щонайменше {MIN_PARTICIPANTS} людей.
          </p>
        ) : (
          <ul className="space-y-4">
            {room.participants.map((participant) => (
              <li
                key={participant.id}
                className={`rounded-2xl border p-4 ${
                  participant.isMe
                    ? 'border-red-200 bg-red-50/40'
                    : 'border-slate-200 bg-slate-50/70'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3.5">
                    {/* Аватар учасника */}
                    {participant.imageUrl ? (
                      <img
                        src={participant.imageUrl}
                        alt={participant.name}
                        className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-red-100 text-sm font-bold text-red-800">
                        {getInitials(participant.name)}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{participant.name}</span>
                        {participant.isMe && (
                          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                            Ви
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            participant.status === 'CONFIRMED'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-amber-200 bg-amber-50 text-amber-800'
                          }`}
                        >
                          {participant.status === 'CONFIRMED' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>Підтверджено</span>
                            </>
                          ) : (
                            <>
                              <Clock className="h-3 w-3" aria-hidden="true" />
                              <span>Очікує підтвердження</span>
                            </>
                          )}
                        </span>
                      </div>

                      {participant.email && (
                        <div className="mt-0.5 text-sm break-all text-slate-600">
                          {participant.email}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Кнопки адміна на картці учасника */}
                  {room.isAdmin && room.status !== 'DRAWN' && (
                    <div className="flex items-center gap-2">
                      <label
                        htmlFor={`participant-photo-${participant.id}`}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {uploadingParticipantId === participant.id ? 'Завантаження...' : 'Фото'}
                        </span>
                        <input
                          id={`participant-photo-${participant.id}`}
                          aria-label={`Завантажити фото для ${participant.name}`}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="sr-only"
                          disabled={uploadingParticipantId === participant.id}
                          onChange={(e) => handleUploadParticipantPhoto(participant.id, e)}
                        />
                      </label>

                      <button
                        type="button"
                        onClick={() => handleDeleteParticipant(participant.id)}
                        disabled={deletingId === participant.id || isDrawing || isPublishing}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{deletingId === participant.id ? 'Видалення...' : 'Видалити'}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Власна секція учасника для побажання та підтвердження */}
                {participant.isMe && (
                  <div className="mt-4 border-t border-red-200/70 pt-3">
                    {room.status === 'DRAFT' && (
                      <p className="text-xs text-slate-600">
                        Ви зможете підтвердити участь і вказати побажання після публікації кімнати.
                      </p>
                    )}

                    {room.status === 'OPEN' && (
                      <form onSubmit={handleSaveMyParticipation} noValidate className="space-y-3">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                          <Lock className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                          <span>
                            Ваше побажання (бачите лише ви, а після розподілу — ваш Таємний Санта)
                          </span>
                        </div>

                        <textarea
                          id="my-wishlist"
                          aria-label="Моє побажання"
                          rows={2}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-red-600 focus:ring-2 focus:ring-red-600/20 focus:outline-none"
                          placeholder="Наприклад: теплий плед, настільна гра або будь-який сюрприз (необовʼязково)"
                          value={wishlistInput}
                          onChange={(e) => setWishlistInput(e.target.value)}
                          disabled={isSavingParticipation}
                        />

                        {wishlistError && (
                          <p role="alert" className="text-xs text-red-600">
                            {wishlistError}
                          </p>
                        )}
                        {wishlistSavedMessage && (
                          <p role="status" className="text-xs font-medium text-emerald-700">
                            {wishlistSavedMessage}
                          </p>
                        )}

                        <button
                          type="submit"
                          disabled={isSavingParticipation}
                          className="inline-flex items-center gap-2 rounded-xl bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          <span>
                            {isSavingParticipation
                              ? 'Збереження...'
                              : participant.status === 'PENDING'
                                ? 'Підтвердити участь'
                                : 'Оновити побажання'}
                          </span>
                        </button>
                      </form>
                    )}

                    {room.status === 'DRAWN' && (
                      <p className="text-sm text-slate-700">
                        <strong className="font-semibold">Ваше побажання:</strong>{' '}
                        {participant.wishlist ?? 'не вказано'}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

export function RoomPage() {
  const { id } = useParams<{ id: string }>();

  if (!id) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold text-slate-900">Кімнату не знайдено</h1>
        <Link
          to="/rooms"
          className="mt-4 inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-800"
        >
          До списку кімнат
        </Link>
      </section>
    );
  }

  return <RoomView key={id} roomId={id} />;
}
