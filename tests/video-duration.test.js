import test from 'node:test';
import assert from 'node:assert/strict';
import cloud from '../src/config/cloudinary.js';
import { Class } from '../src/models/Class.js';
import { saveVideo, videoDuration } from '../src/services/video.service.js';

test('missing or invalid metadata cannot silently become zero', () => {
  for (const duration of [undefined, null, 0, -1, NaN, Infinity]) {
    assert.throws(() => videoDuration({ duration }), { statusCode: 503 });
  }
  assert.equal(videoDuration({ video: { duration: 10.5 } }), 10.5);
});

test('upload saves fractional seconds and class totals include all modules', async t => {
  const course = new Class({ modules: [{ lessons: [] }, { lessons: [{ duration: 7 }] }] });
  const mod = course.modules[0];
  const teacher = '123456789012345678901234';
  const publicId = 'studytracker/' + teacher + '/' + course.id + '/clip';
  t.mock.method(Class, 'findOne', async () => course);
  t.mock.method(cloud, 'url', () => 'thumbnail');
  let duration;
  t.mock.method(cloud.api, 'resource', async (id, options) => {
    assert.equal(id, publicId);
    assert.equal(options.media_metadata, true);
    return { duration, public_id: id, resource_type: 'video', format: 'mp4', secure_url: 'https://example.org/video.mp4' };
  });
  const write = t.mock.method(Class, 'findOneAndUpdate', async (_, update) => {
    mod.lessons.push(update.$push['modules.$[targetModule].lessons']);
    return course;
  });
  const save = () => saveVideo(course.id, mod.id, teacher, { publicId, title: 'Clip' });
  await assert.rejects(save(), { statusCode: 503 });
  assert.equal(write.mock.callCount(), 0);
  duration = 10.25;
  assert.equal((await save()).duration, 10.25);
  assert.equal(course.toJSON().totalDuration, 17.25);
});
