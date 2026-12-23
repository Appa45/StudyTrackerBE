import mongoose from 'mongoose';
import { Class } from '../src/models/Class.js';
import { fetchVideoMetadata, videoDuration } from '../src/services/video.service.js';

// Run from the backend root. Only --apply enables writes.
const apply = process.argv.includes('--apply');
const missing = { $in: [0, null] };
const counts = { found: 0, verified: 0, updated: 0, failed: 0 };
try {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: false, autoCreate: false });
  const cursor = Class.find({ 'modules.lessons.duration': missing })
    .select('modules._id modules.lessons._id modules.lessons.publicId modules.lessons.videoType modules.lessons.duration')
    .lean().cursor();
  for await (const course of cursor) {
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        const { publicId, duration, videoType } = lesson;
        if (!publicId || (videoType && videoType !== 'cloudinary') ||
            (duration != null && duration !== 0)) continue;
        counts.found++;
        try {
          const seconds = videoDuration(await fetchVideoMetadata(publicId));
          counts.verified++;
          console.log(String(lesson._id), seconds, 'seconds');
          if (!apply) continue;
          // Recheck identity and duration atomically in case the lesson changed.
          const result = await Class.updateOne(
            { _id: course._id },
            { $set: { 'modules.$[m].lessons.$[l].duration': seconds } },
            { timestamps: false, arrayFilters: [
              { 'm._id': mod._id },
              { 'l._id': lesson._id, 'l.publicId': publicId, 'l.duration': missing },
            ] }
          );
          counts.updated += result.modifiedCount;
        } catch (err) {
          counts.failed++;
          console.error('Failed lesson', String(lesson._id), err.http_code || err.statusCode || err.name);
          if (err.http_code === 420 || err.http_code === 429) throw new Error('Cloudinary rate limit reached.');
        }
      }
    }
  }
  if (counts.failed) process.exitCode = 1;
} catch (err) {
  console.error('Duration repair stopped:', err.name, err.code || '');
  process.exitCode = 1;
} finally {
  console.log(apply ? 'Apply' : 'Dry run', counts);
  await mongoose.disconnect();
}
