import { describe, expect, it, vi } from 'vitest';
import {
  buildSantaAssignmentEmail,
  createEmailService,
  EmailService,
  type EmailTransport,
  type SantaAssignmentEmailPayload,
} from './email.service.js';

const basePayload: SantaAssignmentEmailPayload = {
  roomName: 'Офіс 2026',
  budget: '500 грн',
  giverName: 'Олег',
  giverEmail: 'oleg@example.com',
  receiverName: 'Анна',
  receiverWishlist: 'Теплі шкарпетки та чай',
  personalToken: 'secret-token-123',
};

describe('buildSantaAssignmentEmail', () => {
  it('includes room, budget, receiver, wishlist, and normalized personal link', () => {
    const email = buildSantaAssignmentEmail(basePayload, 'http://localhost:5173/');

    expect(email.subject).toContain('Офіс 2026');
    expect(email.revealUrl).toBe('http://localhost:5173/my-santa/secret-token-123');

    expect(email.text).toContain('Привіт, Олег!');
    expect(email.text).toContain('Офіс 2026');
    expect(email.text).toContain('Бюджет подарунка: 500 грн');
    expect(email.text).toContain('Анна');
    expect(email.text).toContain('Теплі шкарпетки та чай');
    expect(email.text).toContain('http://localhost:5173/my-santa/secret-token-123');

    expect(email.html).toContain('Олег');
    expect(email.html).toContain('Анна');
    expect(email.html).toContain('500 грн');
    expect(email.html).toContain('Теплі шкарпетки та чай');
    expect(email.html).toContain('href="http://localhost:5173/my-santa/secret-token-123"');
  });

  it('handles missing optional budget and wishlist gracefully', () => {
    const email = buildSantaAssignmentEmail(
      {
        ...basePayload,
        budget: null,
        receiverWishlist: null,
      },
      'https://santa.example.com',
    );

    expect(email.text).not.toContain('Бюджет подарунка');
    expect(email.text).toContain('Побажання: не вказані');
    expect(email.html).not.toContain('Бюджет подарунка:');
    expect(email.html).toContain('не вказані');
  });

  it('escapes HTML special characters in user-provided fields', () => {
    const email = buildSantaAssignmentEmail(
      {
        ...basePayload,
        roomName: 'Команда <A&B>',
        receiverWishlist: '<script>alert("xss")</script> & кава',
      },
      'https://santa.example.com',
    );

    expect(email.html).not.toContain('<script>');
    expect(email.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; кава');
    expect(email.html).toContain('Команда &lt;A&amp;B&gt;');
  });
});

describe('EmailService', () => {
  it('sends email via provided transport with expected fields', async () => {
    const sendMailMock = vi.fn().mockResolvedValue({ messageId: 'mock-1' });
    const mockTransport: EmailTransport = { sendMail: sendMailMock };

    const service = new EmailService({
      transport: mockTransport,
      from: 'Santa <santa@example.com>',
      appBaseUrl: 'http://localhost:5173',
    });

    await service.sendSantaAssignment(basePayload);

    expect(sendMailMock).toHaveBeenCalledTimes(1);
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Santa <santa@example.com>',
        to: 'oleg@example.com',
        subject: expect.stringContaining('Офіс 2026'),
        text: expect.stringContaining('Анна'),
        html: expect.stringContaining('Анна'),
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

    await expect(service.sendSantaAssignment(basePayload)).rejects.toThrow(
      'SMTP connection failed',
    );
  });

  it('uses fallback jsonTransport when SMTP_HOST is not configured', async () => {
    const service = createEmailService({
      NODE_ENV: 'test',
      APP_BASE_URL: 'http://localhost:5173',
    });

    await expect(service.sendSantaAssignment(basePayload)).resolves.toBeUndefined();
  });
});
