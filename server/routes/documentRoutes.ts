import fs from 'fs';
import { Router, type Response } from 'express';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidObjectId } from '../middleware/sanitize.ts';
import { resolveSafeUploadPath } from '../middleware/upload.ts';
import { DocumentFile } from '../models/Document.ts';
import { DonationRequest } from '../models/DonationRequest.ts';

const router = Router();

router.get('/:id/file', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid document ID.' });
      return;
    }

    const doc = await DocumentFile.findById(id).lean();
    if (!doc) {
      res.status(404).json({ error: 'Document not found.' });
      return;
    }

    const user = req.user;
    const isOwner = user && String(doc.ownerId) === String(user._id);
    const isAdmin = user && user.role === 'admin';

    // Sensitive documents (CNIC, proof of need, NGO certificate, payment proof, request attachment)
    // are strictly confined to owner and administrator.
    if (doc.isSensitive) {
      if (!isOwner && !isAdmin) {
        res.status(403).json({ error: 'Access to sensitive verification documents is restricted.' });
        return;
      }
    } else if (doc.docType === 'request_image' && doc.relatedRequestId) {
      // Request cover images are public only if the request is approved/completed, or to owner/admin
      if (!isOwner && !isAdmin) {
        const reqDoc = await DonationRequest.findById(doc.relatedRequestId).select('status').lean();
        if (!reqDoc || !['approved', 'completed'].includes(reqDoc.status)) {
          res.status(403).json({ error: 'This request image is not publicly accessible.' });
          return;
        }
      }
    }

    const safePath = resolveSafeUploadPath(doc.storedFilename);
    if (!safePath || !fs.existsSync(safePath)) {
      res.status(404).json({ error: 'File no longer exists on disk.' });
      return;
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.originalName)}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(safePath);
  } catch (err) {
    console.error('[Document] File download error:', err);
    res.status(500).json({ error: 'Unable to retrieve document.' });
  }
});

export default router;
