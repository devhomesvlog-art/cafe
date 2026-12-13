import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import nodemailer from 'nodemailer';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

interface NotificationPayload {
  event:
    | 'reservation_received'
    | 'reservation_confirmed'
    | 'reservation_rejected'
    | 'reservation_cancelled'
    | 'reservation_updated'
    | 'admin_new_reservation';
  reservationCode: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  date: string;
  time: string;
  guests: number;
  tableName?: string;
  seatingPreference?: string;
  status: string;
  notes?: string;
}

function getEmailConfig() {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || 'Farzi Café <reservations@farzicafe.example>';
  const adminEmail = process.env.ADMIN_ALERT_EMAIL?.trim() || '';

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    user,
    pass,
    from,
    adminEmail,
  };
}

function getWhatsAppConfig() {
  const token = process.env.WHATSAPP_API_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  return {
    configured: Boolean(token && phoneNumberId),
    token,
    phoneNumberId,
  };
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildEmailContent(payload: NotificationPayload): { subject: string; text: string; html: string } {
  const titles: Record<NotificationPayload['event'], string> = {
    reservation_received: `Reservation Request Received · ${payload.reservationCode}`,
    reservation_confirmed: `Reservation Confirmed · ${payload.reservationCode}`,
    reservation_rejected: `Reservation Update · ${payload.reservationCode}`,
    reservation_cancelled: `Reservation Cancelled · ${payload.reservationCode}`,
    reservation_updated: `Reservation Details Updated · ${payload.reservationCode}`,
    admin_new_reservation: `New Table Reservation · ${payload.reservationCode}`,
  };

  const subject = `Farzi Café Connaught Place — ${titles[payload.event]}`;
  const safeName = escapeHtml(payload.customerName);
  const safeCode = escapeHtml(payload.reservationCode);
  const safeDate = escapeHtml(payload.date);
  const safeTime = escapeHtml(payload.time);
  const safeTable = escapeHtml(payload.tableName || 'Assigned on arrival');
  const safeSeating = escapeHtml(payload.seatingPreference || 'Any');
  const safeStatus = escapeHtml(payload.status.toUpperCase());
  const safeNotes = payload.notes ? escapeHtml(payload.notes) : '';

  const text = [
    `Farzi Café — Connaught Place, New Delhi`,
    titles[payload.event],
    ``,
    `Reservation ID: ${payload.reservationCode}`,
    `Guest: ${payload.customerName}`,
    `Date: ${payload.date}`,
    `Time: ${payload.time} IST`,
    `Party Size: ${payload.guests} guests`,
    `Table: ${payload.tableName || 'Assigned on arrival'} (${payload.seatingPreference || 'Any'})`,
    `Status: ${payload.status.toUpperCase()}`,
    payload.notes ? `Notes: ${payload.notes}` : '',
    ``,
    `E-38/39, Inner Circle, Connaught Place, New Delhi 110001`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="background:#11100F;color:#F3EBDD;padding:32px;font-family:Georgia,serif;max-width:600px;margin:0 auto;border:1px solid #B69A68;">
      <p style="font-family:sans-serif;font-size:11px;letter-spacing:0.25em;text-transform:uppercase;color:#B69A68;margin:0 0 12px;">Farzi Café · Connaught Place</p>
      <h1 style="font-size:28px;font-weight:500;margin:0 0 20px;color:#F3EBDD;">${escapeHtml(titles[payload.event])}</h1>
      <table style="width:100%;border-collapse:collapse;font-family:sans-serif;font-size:14px;">
        <tr><td style="padding:8px 0;color:#A59B8C;">Reservation ID</td><td style="padding:8px 0;text-align:right;color:#B69A68;font-weight:600;">${safeCode}</td></tr>
        <tr><td style="padding:8px 0;color:#A59B8C;border-top:1px solid rgba(182,154,104,0.2);">Guest</td><td style="padding:8px 0;text-align:right;border-top:1px solid rgba(182,154,104,0.2);">${safeName}</td></tr>
        <tr><td style="padding:8px 0;color:#A59B8C;border-top:1px solid rgba(182,154,104,0.2);">Date & Time</td><td style="padding:8px 0;text-align:right;border-top:1px solid rgba(182,154,104,0.2);">${safeDate} at ${safeTime} IST</td></tr>
        <tr><td style="padding:8px 0;color:#A59B8C;border-top:1px solid rgba(182,154,104,0.2);">Party Size</td><td style="padding:8px 0;text-align:right;border-top:1px solid rgba(182,154,104,0.2);">${Number(payload.guests)} guests</td></tr>
        <tr><td style="padding:8px 0;color:#A59B8C;border-top:1px solid rgba(182,154,104,0.2);">Seating</td><td style="padding:8px 0;text-align:right;border-top:1px solid rgba(182,154,104,0.2);">${safeTable} · ${safeSeating}</td></tr>
        <tr><td style="padding:8px 0;color:#A59B8C;border-top:1px solid rgba(182,154,104,0.2);">Status</td><td style="padding:8px 0;text-align:right;border-top:1px solid rgba(182,154,104,0.2);color:#B69A68;">${safeStatus}</td></tr>
      </table>
      ${safeNotes ? `<p style="font-family:sans-serif;font-size:13px;color:#F3EBDD;margin-top:20px;padding-top:16px;border-top:1px solid rgba(182,154,104,0.2);"><strong>Note:</strong> ${safeNotes}</p>` : ''}
      <p style="font-family:sans-serif;font-size:12px;color:#A59B8C;margin-top:24px;">E-38/39, Inner Circle, Connaught Place, New Delhi 110001</p>
    </div>
  `;

  return { subject, text, html };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timezone: 'Asia/Kolkata' });
  });

  app.get('/api/notifications/status', (_req, res) => {
    const email = getEmailConfig();
    const whatsapp = getWhatsAppConfig();
    res.json({
      email: {
        configured: email.configured,
        host: email.configured ? email.host : null,
        adminAlertsConfigured: Boolean(email.configured && email.adminEmail),
        missingVars: email.configured
          ? []
          : ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'],
      },
      whatsapp: {
        configured: whatsapp.configured,
        missingVars: whatsapp.configured
          ? []
          : ['WHATSAPP_API_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID'],
      },
    });
  });

  app.post('/api/notifications/send', async (req, res) => {
    const payload = req.body as Partial<NotificationPayload>;
    if (
      !payload ||
      typeof payload.event !== 'string' ||
      typeof payload.reservationCode !== 'string' ||
      typeof payload.customerName !== 'string' ||
      typeof payload.customerEmail !== 'string' ||
      typeof payload.date !== 'string' ||
      typeof payload.time !== 'string' ||
      typeof payload.guests !== 'number'
    ) {
      res.status(400).json({ sent: false, error: 'Invalid notification payload.' });
      return;
    }

    const emailConfig = getEmailConfig();
    const whatsappConfig = getWhatsAppConfig();

    const results: {
      email: { attempted: boolean; sent: boolean; configured: boolean; message: string };
      whatsapp: { attempted: boolean; sent: boolean; configured: boolean; message: string };
    } = {
      email: {
        attempted: false,
        sent: false,
        configured: emailConfig.configured,
        message: 'SMTP email service is not configured (missing SMTP_HOST, SMTP_USER, or SMTP_PASS).',
      },
      whatsapp: {
        attempted: false,
        sent: false,
        configured: whatsappConfig.configured,
        message: 'WhatsApp Business API is not configured (missing WHATSAPP_API_TOKEN or WHATSAPP_PHONE_NUMBER_ID).',
      },
    };

    if (emailConfig.configured) {
      results.email.attempted = true;
      try {
        const transporter = nodemailer.createTransport({
          host: emailConfig.host,
          port: emailConfig.port,
          secure: emailConfig.port === 465,
          auth: {
            user: emailConfig.user,
            pass: emailConfig.pass,
          },
        });

        const content = buildEmailContent(payload as NotificationPayload);
        const recipient =
          payload.event === 'admin_new_reservation' && emailConfig.adminEmail
            ? emailConfig.adminEmail
            : payload.customerEmail;

        await transporter.sendMail({
          from: emailConfig.from,
          to: recipient,
          subject: content.subject,
          text: content.text,
          html: content.html,
        });

        results.email.sent = true;
        results.email.message = `Email delivered to ${recipient}.`;
      } catch (error) {
        results.email.sent = false;
        results.email.message =
          error instanceof Error ? `SMTP delivery failed: ${error.message}` : 'SMTP delivery failed.';
      }
    }

    // Return honest delivery status — never pretend unconfigured channels sent
    res.json({
      ok: true,
      results,
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Farzi Café server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
