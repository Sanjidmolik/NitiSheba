import express, { type NextFunction, type Response } from 'express';
import fs from 'node:fs';
import { authenticateBearer, type AuthenticatedRequest, type AuthUser } from '../accounts/auth.ts';
import { db } from '../common/db.ts';
import { createNotification } from '../common/notifications.ts';
import { ATTACHMENT_STORAGE_DIR, messageAttachmentUpload, resolveConfinedFile } from '../common/storage.ts';
import { getAuthorizedDispute } from '../disputes/routes.ts';

function isConversationMember(conv: { participant_one_id: number; participant_two_id: number; mediator_id: number | null }, user: AuthUser) {
  return (
    user.role === 'admin' ||
    conv.participant_one_id === user.id ||
    conv.participant_two_id === user.id ||
    (user.role === 'mediator' && conv.mediator_id === user.id)
  );
}

export function createMessagingRouter(): express.Router {
  const router = express.Router();

  router.get('/conversations', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const user = req.user!;
    const selectClause = `
      SELECT c.*,
             u1.full_name AS participant_one_name, u1.role AS participant_one_role,
             u2.full_name AS participant_two_name, u2.role AS participant_two_role,
             um.full_name AS mediator_name,
             (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.is_read = 0 AND m.sender_id != ?) AS unread_count,
             (SELECT m.body FROM messages m WHERE m.conversation_id = c.id ORDER BY m.id DESC LIMIT 1) AS last_message
      FROM conversations c
      JOIN users u1 ON u1.id = c.participant_one_id
      JOIN users u2 ON u2.id = c.participant_two_id
      LEFT JOIN users um ON um.id = c.mediator_id
    `;
    let conversations;
    if (user.role === 'admin') {
      conversations = db.prepare(`${selectClause} ORDER BY c.updated_at DESC`).all(user.id);
    } else {
      conversations = db
        .prepare(
          `${selectClause}
           WHERE c.participant_one_id = ? OR c.participant_two_id = ? OR c.mediator_id = ?
           ORDER BY c.updated_at DESC`
        )
        .all(user.id, user.id, user.id, user.id);
    }
    res.json({ conversations });
  });

  router.post('/conversations', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const recipientEmail = typeof req.body?.recipient_email === 'string' ? req.body.recipient_email.trim().toLowerCase() : '';
    const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
    const initialMessage = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const agreementId = req.body?.agreement_id ? Number(req.body.agreement_id) : null;

    if (!recipientEmail || !subject || !initialMessage) {
      res.status(400).json({ error: 'Recipient email, subject, and opening message are required.' });
      return;
    }

    const recipient = db.prepare('SELECT id, full_name FROM users WHERE email = ? AND is_active = 1').get(recipientEmail) as
      | { id: number; full_name: string }
      | undefined;
    if (!recipient || recipient.id === req.user!.id) {
      res.status(404).json({ error: 'Valid active recipient not found.' });
      return;
    }

    const now = new Date().toISOString();
    const convId = Number(
      db
        .prepare(
          `INSERT INTO conversations (subject, dispute_id, agreement_id, participant_one_id, participant_two_id, mediator_id, created_at, updated_at)
           VALUES (?, NULL, ?, ?, ?, NULL, ?, ?)`
        )
        .run(subject, agreementId, req.user!.id, recipient.id, now, now).lastInsertRowid
    );

    db.prepare(`
      INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
      VALUES (?, NULL, ?, ?, 'party_message', 0, ?)
    `).run(convId, req.user!.id, initialMessage, now);

    createNotification({
      userId: recipient.id,
      titleEn: `New message from ${req.user!.full_name}`,
      titleBn: `${req.user!.full_name}-এর নিকট থেকে নতুন বার্তা`,
      bodyEn: `${subject}: ${initialMessage.slice(0, 80)}`,
      bodyBn: `${subject}: ${initialMessage.slice(0, 80)}`,
      linkTab: 'messages',
      referenceId: convId,
    });

    res.status(201).json({ conversation: db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) });
  });

  router.get('/conversations/:id/messages', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const convId = Number(req.params.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as
      | { id: number; participant_one_id: number; participant_two_id: number; mediator_id: number | null }
      | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    if (!isConversationMember(conv, req.user!)) {
      res.status(403).json({ error: 'You are not authorized to read this conversation.' });
      return;
    }

    db.prepare('UPDATE messages SET is_read = 1 WHERE conversation_id = ? AND sender_id != ?').run(convId, req.user!.id);

    const messages = db.prepare(`
      SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
      FROM messages m
      JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC, m.id ASC
    `).all(convId);

    res.json({ conversation: conv, messages });
  });

  router.post('/conversations/:id/messages', authenticateBearer, (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const convId = Number(req.params.id);
    const conv = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convId) as
      | { id: number; dispute_id: number | null; subject: string; participant_one_id: number; participant_two_id: number; mediator_id: number | null }
      | undefined;
    if (!conv) {
      res.status(404).json({ error: 'Conversation not found.' });
      return;
    }
    if (!isConversationMember(conv, req.user!)) {
      res.status(403).json({ error: 'Unauthorized to post in this conversation.' });
      return;
    }

    messageAttachmentUpload.single('attachment')(req, res, (uploadErr: unknown) => {
      if (uploadErr) {
        res.status(400).json({ error: uploadErr instanceof Error ? uploadErr.message : 'Attachment upload failed.' });
        return;
      }
      const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
      if (!body && !req.file) {
        res.status(400).json({ error: 'Message body or attachment is required.' });
        return;
      }

      const now = new Date().toISOString();
      const messageType = req.user!.role === 'mediator' ? 'mediator_note' : 'party_message';
      const origName = req.file ? req.file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) : null;

      const msgId = Number(
        db
          .prepare(
            `INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, attachment_original_name, attachment_stored_name, attachment_mime_type, is_read, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
          )
          .run(
            convId,
            conv.dispute_id,
            req.user!.id,
            body || `Attached file: ${origName}`,
            messageType,
            origName,
            req.file ? req.file.filename : null,
            req.file ? req.file.mimetype : null,
            now
          ).lastInsertRowid
      );

      db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, convId);
      if (conv.dispute_id) {
        db.prepare('UPDATE disputes SET updated_at = ? WHERE id = ?').run(now, conv.dispute_id);
      }

      const recipients = [conv.participant_one_id, conv.participant_two_id, conv.mediator_id].filter(
        (uid): uid is number => typeof uid === 'number' && uid !== req.user!.id
      );
      for (const uid of new Set(recipients)) {
        createNotification({
          userId: uid,
          titleEn: `New message: ${conv.subject}`,
          titleBn: `নতুন বার্তা: ${conv.subject}`,
          bodyEn: `${req.user!.full_name}: ${(body || origName || '').slice(0, 80)}`,
          bodyBn: `${req.user!.full_name}: ${(body || origName || '').slice(0, 80)}`,
          linkTab: 'messages',
          referenceId: convId,
        });
      }

      const message = db.prepare(`
        SELECT m.*, u.full_name AS sender_name, u.role AS sender_role
        FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?
      `).get(msgId);
      res.status(201).json({ message });
    });
    void next;
  });

  // Backwards-compatible dispute message endpoint used by Dispute dossier view
  router.post('/disputes/:id/messages', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const disputeId = Number(req.params.id);
    const { error, dispute } = getAuthorizedDispute(disputeId, req.user!);
    if (error === 404) {
      res.status(404).json({ error: 'Dispute not found.' });
      return;
    }
    if (error === 403 || !dispute) {
      res.status(403).json({ error: 'Unauthorized to post messages on this dispute.' });
      return;
    }

    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    if (!body) {
      res.status(400).json({ error: 'Message body cannot be empty.' });
      return;
    }

    const now = new Date().toISOString();
    let conv = db.prepare('SELECT id FROM conversations WHERE dispute_id = ?').get(disputeId) as { id: number } | undefined;
    if (!conv) {
      const convId = Number(
        db
          .prepare(
            `INSERT INTO conversations (subject, dispute_id, agreement_id, participant_one_id, participant_two_id, mediator_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            `Case ${dispute.case_number}`,
            disputeId,
            dispute.agreement_id ? Number(dispute.agreement_id) : null,
            dispute.filed_by,
            dispute.respondent_id,
            dispute.mediator_id,
            now,
            now
          ).lastInsertRowid
      );
      conv = { id: convId };
    }

    const messageType = req.user!.role === 'mediator' ? 'mediator_note' : 'party_message';
    const msgId = Number(
      db
        .prepare(
          `INSERT INTO messages (conversation_id, dispute_id, sender_id, body, message_type, is_read, created_at)
           VALUES (?, ?, ?, ?, ?, 0, ?)`
        )
        .run(conv.id, disputeId, req.user!.id, body, messageType, now).lastInsertRowid
    );
    db.prepare('UPDATE conversations SET updated_at = ? WHERE id = ?').run(now, conv.id);
    db.prepare('UPDATE disputes SET updated_at = ? WHERE id = ?').run(now, disputeId);

    const recipients = [dispute.filed_by, dispute.respondent_id, dispute.mediator_id].filter(
      (uid): uid is number => typeof uid === 'number' && uid !== req.user!.id
    );

    for (const uid of new Set(recipients)) {
      createNotification({
        userId: uid,
        titleEn: `New message on case ${String(dispute.case_number)}`,
        titleBn: `মামলা ${String(dispute.case_number)}-এ নতুন বার্তা`,
        bodyEn: `${req.user!.full_name}: ${body.slice(0, 90)}`,
        bodyBn: `${req.user!.full_name}: ${body.slice(0, 90)}`,
        linkTab: 'disputes',
        referenceId: disputeId,
      });
    }

    const message = db.prepare(`
      SELECT msg.*, u.full_name AS sender_name, u.role AS sender_role
      FROM messages msg JOIN users u ON u.id = msg.sender_id WHERE msg.id = ?
    `).get(msgId);
    res.status(201).json({ message });
  });

  router.get('/messages/:id/attachment', authenticateBearer, (req: AuthenticatedRequest, res: Response) => {
    const msgId = Number(req.params.id);
    const msg = db.prepare(`
      SELECT m.*, c.participant_one_id, c.participant_two_id, c.mediator_id
      FROM messages m
      JOIN conversations c ON c.id = m.conversation_id
      WHERE m.id = ?
    `).get(msgId) as
      | {
          attachment_stored_name: string | null;
          attachment_original_name: string | null;
          attachment_mime_type: string | null;
          participant_one_id: number;
          participant_two_id: number;
          mediator_id: number | null;
        }
      | undefined;

    if (!msg || !msg.attachment_stored_name) {
      res.status(404).json({ error: 'Attachment not found.' });
      return;
    }
    if (!isConversationMember(msg, req.user!)) {
      res.status(403).json({ error: 'Unauthorized to access this message attachment.' });
      return;
    }
    const resolved = resolveConfinedFile(ATTACHMENT_STORAGE_DIR, msg.attachment_stored_name);
    if (!resolved) {
      res.status(404).json({ error: 'Attachment unavailable.' });
      return;
    }
    res.setHeader('Content-Type', msg.attachment_mime_type || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${msg.attachment_original_name || 'attachment'}"`);
    fs.createReadStream(resolved).pipe(res);
  });

  return router;
}
