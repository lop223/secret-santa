import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildDrawReadyEmail,
  buildOtpEmail,
  buildRoomInvitationEmail,
  buildSantaAssignmentEmail,
  createEmailService,
  EmailService,
  type EmailTransport,
  type SantaAssignmentEmailPayload,
} from './email.service.js';

const legacyPayload: SantaAssignmentEmailPayload = {
  roomName: 'Офіс 2026',
  budget: '500 грн',
  giverName: 'Олег',
  giverEmail: 'oleg@example.com',
  receiverName: 'Анна',
  receiverWishlist: 'Теплі шкарпетки та чай',
  personalToken: 'secret-token-123',
};

describe('buildOtpEmail', () => {
  it('renders OTP code and expiration in text and html', () => {
    const email = buildOtpEmail('482910', 10);

    expect(email.subject).toContain('Код підтвердження входу');
    expect(email.text).toContain('482910');
    expect(email.text).toContain('10 хвилин');
    expect(email.html).toContain('482910');
    expect(email.html).toContain('10 хвилин');
  });

  it('escapes HTML characters in code if ever malformed', () => {
    const email = buildOtpEmail('<1234>', 5);

    expect(email.html).not.toContain('<1234>');
    expect(email.html).toContain('&lt;1234&gt;');
  });
});

describe('buildRoomInvitationEmail', () => {
  it('includes participant, room, budget, and normalized invite link', () => {
    const email = buildRoomInvitationEmail(
      {
        roomName: 'Друзі 2026',
        budget: '500 грн',
        participantName: 'Анна',
        participantEmail: 'anna@example.com',
        inviteToken: 'inv-token-1',
      },
      'http://localhost:5173/',
    );

    expect(email.subject).toContain('Друзі 2026');
    expect(email.inviteUrl).toBe('http://localhost:5173/invite/inv-token-1');
    expect(email.text).toContain('Привіт, Анна!');
    expect(email.text).toContain('Друзі 2026');
    expect(email.text).toContain('Бюджет подарунка: 500 грн');
    expect(email.text).toContain('http://localhost:5173/invite/inv-token-1');
    expect(email.html).toContain('href="http://localhost:5173/invite/inv-token-1"');
  });

  it('omits budget when not specified and escapes HTML', () => {
    const email = buildRoomInvitationEmail(
      {
        roomName: 'Команда <A&B>',
        budget: null,
        participantName: '<script>Анна</script>',
        participantEmail: 'anna@example.com',
        inviteToken: 'inv-token-2',
      },
      'https://santa.example.com',
    );

    expect(email.text).not.toContain('Бюджет подарунка');
    expect(email.html).not.toContain('Бюджет подарунка');
    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;Анна&lt;/script&gt;');
    expect(email.html).toContain('Команда &lt;A&amp;B&gt;');
  });
});

describe('buildDrawReadyEmail', () => {
  it('contains only link to personal assignments page without spoilers', () => {
    const email = buildDrawReadyEmail(
      {
        roomName: 'Офіс 2026',
        budget: '700 грн',
        participantName: 'Олег',
        participantEmail: 'oleg@example.com',
        personalToken: 'personal-abc',
      },
      'https://santa.example.com/',
    );

    expect(email.subject).toContain('Офіс 2026');
    expect(email.assignmentUrl).toBe('https://santa.example.com/my-assignments?token=personal-abc');
    expect(email.text).toContain('Привіт, Олег!');
    expect(email.text).toContain('700 грн');
    expect(email.text).toContain(email.assignmentUrl);
    expect(email.text).not.toContain('Твій підопічний');
    expect(email.html).toContain(`href="${email.assignmentUrl}"`);
    expect(email.html).not.toContain('Твій підопічний');
  });

  it('escapes HTML in room and participant names', () => {
    const email = buildDrawReadyEmail(
      {
        roomName: 'Кімната "Секрет" & Ко',
        budget: null,
        participantName: '<b>Олег</b>',
        participantEmail: 'oleg@example.com',
        personalToken: 'tok-1',
      },
      'http://localhost:5173',
    );

    expect(email.html).not.toContain('<b>Олег</b>');
    expect(email.html).toContain('&lt;b&gt;Олег&lt;/b&gt;');
    expect(email.html).toContain('Кімната &quot;Секрет&quot; &amp; Ко');
  });
});

describe('EmailService', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('sendOtpCode sends mail and logs preview when enabled', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'otp-1' });
    const consoleSpy = vi.spyOn(console, 'info').mockImplementation(() => {});

    const service = new EmailService({
      transport: { sendMail: sendMailMock },
      from: 'Santa <santa@example.com>',
      appBaseUrl: 'http://localhost:5173',
      logPreview: true,
    });

    await service.sendOtpCode('user@example.com', '654321');

    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'user@example.com',
        text: expect.stringContaining('654321'),
      }),
    );
    expect(consoleSpy).toHaveBeenCalledWith('[DEV OTP] Email: user@example.com | Code: 654321');
  });

  it('sendRoomInvitation sends invitation email', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'inv-1' });

    const service = new EmailService({
      transport: { sendMail: sendMailMock },
      from: 'Santa <santa@example.com>',
      appBaseUrl: 'http://localhost:5173',
    });

    await service.sendRoomInvitation({
      roomName: 'Друзі',
      participantName: 'Марія',
      participantEmail: 'maria@example.com',
      inviteToken: 'tok-inv',
    });

    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'maria@example.com',
        text: expect.stringContaining('http://localhost:5173/invite/tok-inv'),
      }),
    );
  });

  it('sendDrawReadyNotification sends link-only email', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'draw-1' });

    const service = new EmailService({
      transport: { sendMail: sendMailMock },
      from: 'Santa <santa@example.com>',
      appBaseUrl: 'http://localhost:5173',
    });

    await service.sendDrawReadyNotification({
      roomName: 'Друзі',
      participantName: 'Марія',
      participantEmail: 'maria@example.com',
      personalToken: 'tok-pers',
    });

    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'maria@example.com',
        text: expect.stringContaining('http://localhost:5173/my-assignments?token=tok-pers'),
      }),
    );
  });

  it('propagates transport errors', async () => {
    const mockTransport: EmailTransport = {
      sendMail: vi.fn().mockRejectedValue(new Error('SMTP connection failed')),
    };

    const service = new EmailService({
      transport: mockTransport,
      from: 'Santa <santa@example.com>',
      appBaseUrl: 'http://localhost:5173',
    });

    await expect(service.sendOtpCode('user@example.com', '123456')).rejects.toThrow(
      'SMTP connection failed',
    );
  });

  it('legacy buildSantaAssignmentEmail and fallback transport remain functional', async () => {
    const email = buildSantaAssignmentEmail(legacyPayload, 'http://localhost:5173');
    expect(email.revealUrl).toBe('http://localhost:5173/my-santa/secret-token-123');

    const service = createEmailService({
      NODE_ENV: 'test',
      APP_BASE_URL: 'http://localhost:5173',
    });

    await expect(service.sendSantaAssignment(legacyPayload)).resolves.toBeUndefined();
  });
});
