import 'dotenv/config';
import { createTransport, type SendMailOptions } from 'nodemailer';

export interface RoomInvitationEmailPayload {
  roomName: string;
  budget?: string | null;
  participantName: string;
  participantEmail: string;
  inviteToken: string;
}

export interface DrawReadyEmailPayload {
  roomName: string;
  budget?: string | null;
  participantName: string;
  participantEmail: string;
  personalToken: string;
}

export interface EmailTransport {
  sendMail(mailOptions: SendMailOptions): Promise<unknown>;
}

export interface EmailServiceOptions {
  transport: EmailTransport;
  from: string;
  appBaseUrl: string;
  logPreview?: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeBaseUrl(appBaseUrl: string): string {
  return appBaseUrl.replace(/\/+$/, '');
}

function renderEmailShell(title: string, bodyHtml: string): string {
  return `
<!DOCTYPE html>
<html lang="uk">
  <head>
    <meta charset="UTF-8" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:24px;background-color:#f6f7fb;font-family:Arial,sans-serif;color:#1f2937;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px;border:1px solid #e5e7eb;">
      <h1 style="margin:0 0 16px;font-size:22px;color:#b91c1c;">Таємний Санта 🎅</h1>
      ${bodyHtml}
    </div>
  </body>
</html>`.trim();
}

export function buildOtpEmail(code: string, expiresInMinutes = 10) {
  const subject = 'Код підтвердження входу — Таємний Санта';
  const safeCode = escapeHtml(code);

  const text = [
    'Ваш одноразовий код для входу в «Таємний Санта»:',
    '',
    code,
    '',
    `Код дійсний протягом ${expiresInMinutes} хвилин.`,
    'Якщо ви не запитували цей код, просто проігноруйте цей лист.',
  ].join('\n');

  const html = renderEmailShell(
    subject,
    `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">
        Ваш одноразовий код для входу в застосунок <strong>«Таємний Санта»</strong>:
      </p>
      <div style="margin:0 0 18px;padding:16px;background:#fef2f2;border:1px solid #fecaca;border-radius:8px;text-align:center;">
        <span style="font-family:monospace;font-size:32px;font-weight:bold;letter-spacing:6px;color:#991b1b;">
          ${safeCode}
        </span>
      </div>
      <p style="margin:0 0 8px;font-size:14px;color:#374151;">
        Код дійсний протягом <strong>${expiresInMinutes} хвилин</strong>.
      </p>
      <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;">
        Якщо ви не запитували цей код, просто проігноруйте цей лист.
      </p>
    `,
  );

  return { subject, text, html };
}

export function buildRoomInvitationEmail(payload: RoomInvitationEmailPayload, appBaseUrl: string) {
  const inviteUrl = `${normalizeBaseUrl(appBaseUrl)}/invite/${encodeURIComponent(payload.inviteToken)}`;
  const subject = `Запрошення до «Таємного Санти» у кімнаті «${payload.roomName}»`;

  const text = [
    `Привіт, ${payload.participantName}!`,
    '',
    `Тебе запросили взяти участь у грі «Таємний Санта» в кімнаті «${payload.roomName}».`,
    payload.budget ? `Бюджет подарунка: ${payload.budget}` : null,
    '',
    'Перейди за посиланням нижче, щоб підтвердити участь та (за бажанням) залишити побажання до подарунка:',
    inviteUrl,
    '',
    'Твоє побажання буде видно лише тобі та твоєму Таємному Санті після розподілу.',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const safeParticipantName = escapeHtml(payload.participantName);
  const safeRoomName = escapeHtml(payload.roomName);
  const safeBudget = payload.budget ? escapeHtml(payload.budget) : null;
  const safeInviteUrl = escapeHtml(inviteUrl);

  const html = renderEmailShell(
    subject,
    `
      <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">
        Привіт, <strong>${safeParticipantName}</strong>!
      </p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">
        Тебе запросили взяти участь у грі «Таємний Санта» в кімнаті <strong>«${safeRoomName}»</strong>.
      </p>
      ${
        safeBudget
          ? `<p style="margin:0 0 16px;font-size:14px;color:#4b5563;"><strong>Бюджет подарунка:</strong> ${safeBudget}</p>`
          : ''
      }
      <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#374151;">
        Натисни кнопку нижче, щоб підтвердити свою участь та за бажанням додати побажання до подарунка:
      </p>
      <p style="margin:0 0 20px;">
        <a href="${safeInviteUrl}" style="display:inline-block;background:#b91c1c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;font-size:14px;">
          Підтвердити участь
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;">
        Або скопіюй посилання вручну: <a href="${safeInviteUrl}" style="color:#b91c1c;">${safeInviteUrl}</a><br />
        Побажання побачить лише твій Таємний Санта після жеребкування.
      </p>
    `,
  );

  return { subject, text, html, inviteUrl };
}

export function buildDrawReadyEmail(payload: DrawReadyEmailPayload, appBaseUrl: string) {
  const assignmentUrl = `${normalizeBaseUrl(appBaseUrl)}/my-assignments?token=${encodeURIComponent(payload.personalToken)}`;
  const subject = `Жеребкування у кімнаті «${payload.roomName}» завершено!`;

  const text = [
    `Привіт, ${payload.participantName}!`,
    '',
    `У кімнаті «${payload.roomName}» щойно завершився розподіл «Таємного Санти».`,
    payload.budget ? `Бюджет подарунка: ${payload.budget}` : null,
    '',
    'Щоб дізнатися, кому ти готуєш подарунок і переглянути побажання, відкрий свою персональну сторінку:',
    assignmentUrl,
    '',
    'Тримай це посилання в таємниці, щоб зберегти інтригу!',
  ]
    .filter((line): line is string => line !== null)
    .join('\n');

  const safeParticipantName = escapeHtml(payload.participantName);
  const safeRoomName = escapeHtml(payload.roomName);
  const safeBudget = payload.budget ? escapeHtml(payload.budget) : null;
  const safeAssignmentUrl = escapeHtml(assignmentUrl);

  const html = renderEmailShell(
    subject,
    `
      <p style="margin:0 0 12px;font-size:16px;line-height:1.5;">
        Привіт, <strong>${safeParticipantName}</strong>!
      </p>
      <p style="margin:0 0 14px;font-size:15px;line-height:1.5;">
        У кімнаті <strong>«${safeRoomName}»</strong> щойно завершилося жеребкування!
      </p>
      ${
        safeBudget
          ? `<p style="margin:0 0 16px;font-size:14px;color:#4b5563;"><strong>Бюджет подарунка:</strong> ${safeBudget}</p>`
          : ''
      }
      <p style="margin:0 0 18px;font-size:14px;line-height:1.5;color:#374151;">
        Перейди на свою персональну сторінку, щоб дізнатися, кому ти даруєш подарунок, та переглянути побажання:
      </p>
      <p style="margin:0 0 20px;">
        <a href="${safeAssignmentUrl}" style="display:inline-block;background:#b91c1c;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:bold;font-size:14px;">
          Дізнатися свого підопічного
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#6b7280;line-height:1.5;">
        Або скопіюй посилання вручну: <a href="${safeAssignmentUrl}" style="color:#b91c1c;">${safeAssignmentUrl}</a><br />
        Нікому не передавай це посилання, щоб не зіпсувати сюрприз!
      </p>
    `,
  );

  return { subject, text, html, assignmentUrl };
}

export class EmailService {
  private readonly transport: EmailTransport;
  private readonly from: string;
  private readonly appBaseUrl: string;
  private readonly logPreview: boolean;

  constructor(options: EmailServiceOptions) {
    this.transport = options.transport;
    this.from = options.from;
    this.appBaseUrl = options.appBaseUrl;
    this.logPreview = options.logPreview ?? false;
  }

  async sendOtpCode(email: string, code: string, expiresInMinutes = 10): Promise<void> {
    const { subject, text, html } = buildOtpEmail(code, expiresInMinutes);

    await this.transport.sendMail({
      from: this.from,
      to: email,
      subject,
      text,
      html,
    });

    if (this.logPreview) {
      console.info(`[DEV OTP] Email: ${email} | Code: ${code}`);
    }
  }

  async sendRoomInvitation(payload: RoomInvitationEmailPayload): Promise<void> {
    const { subject, text, html, inviteUrl } = buildRoomInvitationEmail(payload, this.appBaseUrl);

    await this.transport.sendMail({
      from: this.from,
      to: payload.participantEmail,
      subject,
      text,
      html,
    });

    if (this.logPreview) {
      console.info(
        `[DEV INVITE] To: ${payload.participantEmail} | Room: ${payload.roomName} | Link: ${inviteUrl}`,
      );
    }
  }

  async sendDrawReadyNotification(payload: DrawReadyEmailPayload): Promise<void> {
    const { subject, text, html, assignmentUrl } = buildDrawReadyEmail(payload, this.appBaseUrl);

    await this.transport.sendMail({
      from: this.from,
      to: payload.participantEmail,
      subject,
      text,
      html,
    });

    if (this.logPreview) {
      console.info(
        `[DEV DRAW] To: ${payload.participantEmail} | Room: ${payload.roomName} | Link: ${assignmentUrl}`,
      );
    }
  }
}

function parseFromAddress(from: string): { name?: string; email: string } {
  const match = from.match(/^\s*(?:"?([^"]*?)"?\s*)?<([^>]+)>\s*$/);
  if (match) {
    const name = match[1]?.trim();
    const email = match[2].trim();
    return name ? { name, email } : { email };
  }
  return { email: from.trim() };
}

class BrevoHttpTransport implements EmailTransport {
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async sendMail(mailOptions: SendMailOptions): Promise<unknown> {
    const fromStr = typeof mailOptions.from === 'string' ? mailOptions.from : '';
    const sender = parseFromAddress(fromStr);
    const toEmail = typeof mailOptions.to === 'string' ? mailOptions.to : '';

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': this.apiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender,
        to: [{ email: toEmail }],
        subject: mailOptions.subject,
        htmlContent: typeof mailOptions.html === 'string' ? mailOptions.html : undefined,
        textContent: typeof mailOptions.text === 'string' ? mailOptions.text : undefined,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => response.statusText);
      throw new Error(`Brevo API error (${response.status}): ${errorText}`);
    }

    return response.json();
  }
}

export function createEmailService(env: NodeJS.ProcessEnv = process.env): EmailService {
  const from = env.EMAIL_FROM || 'Таємний Санта <no-reply@secret-santa.local>';
  const appBaseUrl = env.APP_BASE_URL || 'http://localhost:5173';
  const brevoApiKey = env.BREVO_API_KEY?.trim();
  const smtpHost = env.SMTP_HOST?.trim();

  if (brevoApiKey && env.NODE_ENV !== 'test') {
    return new EmailService({
      transport: new BrevoHttpTransport(brevoApiKey),
      from,
      appBaseUrl,
      logPreview: false,
    });
  }

  if (smtpHost && env.NODE_ENV !== 'test') {
    const port = Number(env.SMTP_PORT) || 587;
    const secure = env.SMTP_SECURE === 'true';
    const user = env.SMTP_USER?.trim();
    const pass = env.SMTP_PASS?.trim();

    const transport = createTransport({
      host: smtpHost,
      port,
      secure,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });

    return new EmailService({
      transport,
      from,
      appBaseUrl,
      logPreview: false,
    });
  }

  const fallbackTransport = createTransport({ jsonTransport: true });

  return new EmailService({
    transport: fallbackTransport,
    from,
    appBaseUrl,
    logPreview: env.NODE_ENV !== 'test',
  });
}

export const emailService = createEmailService();
