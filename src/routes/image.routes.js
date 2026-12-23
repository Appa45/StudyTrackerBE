import { Router } from 'express';
import { requireAuth, requireTeacher } from '../middleware/auth.middleware.js';
import { User } from '../models/User.js';
import { Class } from '../models/Class.js';
import { signImage, verifyImage, removeImage } from '../services/image.service.js';

const router = Router();

function registerImage(path, { model, owner, field, pending, size, guards }) {
  const publicKey = field + 'PublicId';
  const missing = res => res.status(404).json({ success: false, error: 'Record not found.' });

  router.post(path + '/signature', ...guards, async (req, res) => {
    const filter = owner(req);
    const data = signImage('studytrack/' + field + '/' + filter._id);
    const result = await model.updateOne(filter, { $set: { [pending]: data.fields.public_id } });
    if (!result.matchedCount) return missing(res);
    res.json({ success: true, data });
  });

  router.patch(path, ...guards, async (req, res) => {
    const publicId = req.body?.publicId;
    if (typeof publicId !== 'string' || !publicId || publicId.length > 200) {
      return res.status(400).json({ success: false, error: 'A publicId is required.' });
    }
    const filter = { ...owner(req), [pending]: publicId };
    if (!await model.exists(filter)) return missing(res);
    const url = await verifyImage(publicId, ...size);
    // Consume the pending ID atomically so an older upload cannot replace a newer one.
    const previous = await model.findOneAndUpdate(filter, {
      $set: { [field]: url, [publicKey]: publicId },
      $unset: { [pending]: 1 },
    }, { projection: { [publicKey]: 1 } });
    if (!previous) return missing(res);
    await removeImage(previous[publicKey]);
    res.json({ success: true, data: { [field]: url } });
  });

  router.delete(path, ...guards, async (req, res) => {
    const previous = await model.findOneAndUpdate(owner(req), {
      $set: { [field]: '' },
      $unset: { [publicKey]: 1, [pending]: 1 },
    }, { projection: { [publicKey]: 1 } });
    if (!previous) return missing(res);
    await removeImage(previous[publicKey]);
    res.json({ success: true, data: { [field]: '' } });
  });
}

registerImage('/users/profile/image', {
  model: User, owner: req => ({ _id: req.userId }), guards: [requireAuth],
  field: 'profileImage', pending: 'pendingProfileImage', size: [400, 400],
});
registerImage('/classes/:id/thumbnail', {
  model: Class, owner: req => ({ _id: req.params.id, teacher: req.userId }),
  guards: [requireAuth, requireTeacher],
  field: 'thumbnail', pending: 'pendingThumbnail', size: [1280, 720],
});

export default router;
