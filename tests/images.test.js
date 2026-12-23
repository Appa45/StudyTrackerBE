import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';

Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: 'test-secret-that-is-long-enough',
  CLIENT_URL: 'http://localhost:3000', MONGODB_URI: 'mongodb://localhost/test',
  CLOUDINARY_CLOUD_NAME: 'sample', CLOUDINARY_API_KEY: '123', CLOUDINARY_API_SECRET: 'fake-secret',
});
const { app } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { Class } = await import('../src/models/Class.js');
const { default: cloud } = await import('../src/config/cloudinary.js');
const { signAuthToken } = await import('../src/utils/jwt.js');
const userId = '678901234567890123456789';
const classId = '123456789012345678901234';
const profile = '/api/users/profile/image';
const thumbnail = '/api/classes/' + classId + '/thumbnail';

function login(t, role) {
  t.mock.method(User, 'findById', async () => ({ _id: userId, role }));
  return 'studytrack_token=' + signAuthToken({ userId, role });
}

test('image permissions', async t => {
  await request(app).post(profile + '/signature').expect(401);
  const cookie = login(t, 'student');
  await request(app).post(thumbnail + '/signature').set('Cookie', cookie).expect(403);
  t.mock.method(User, 'exists', async () => null);
  await request(app).patch(profile).set('Cookie', cookie).send({ publicId: 'foreign' }).expect(404);
});

for (const [path, model, field, pending, dimensions] of [
  [profile, User, 'profileImage', 'pendingProfileImage', 'w_400'],
  [thumbnail, Class, 'thumbnail', 'pendingThumbnail', 'w_1280'],
]) {
  test(field + ' signature, verification, replacement and deletion', async t => {
    const cookie = login(t, model === User ? 'student' : 'teacher');
    const owner = model === User ? { _id: userId } : { _id: classId, teacher: userId };
    let publicId;
    t.mock.method(model, 'updateOne', async (filter, update) => {
      assert.deepEqual(filter, owner);
      publicId = update.$set[pending];
      return { matchedCount: 1 };
    });
    const signed = await request(app).post(path + '/signature').set('Cookie', cookie).expect(200);
    const { fields } = signed.body.data;
    assert.equal(fields.public_id, publicId);
    assert.ok(fields.signature);
    assert.ok(!signed.text.includes('fake-secret'));
    t.mock.method(model, 'exists', async filter => {
      assert.deepEqual(filter, { ...owner, [pending]: publicId });
      return true;
    });
    const removed = [];
    t.mock.method(cloud.uploader, 'destroy', async id => removed.push(id));
    let bytes = 5242881;
    t.mock.method(cloud.api, 'resource', async id => ({
      public_id: id, resource_type: 'image', type: 'upload', version: 42, format: 'png', bytes,
    }));
    const key = field + 'PublicId';
    t.mock.method(model, 'findOneAndUpdate', async (filter, update) => {
      if (update.$set[field] === '') {
        assert.deepEqual(filter, owner);
        return { [key]: publicId };
      }
      assert.deepEqual(filter, { ...owner, [pending]: publicId });
      assert.equal(update.$set[key], publicId);
      assert.ok(update.$set[field].includes(dimensions));
      return { [key]: 'old' };
    });
    const save = () => request(app).patch(path).set('Cookie', cookie).send({ publicId });
    await save().expect(400);
    bytes = 1000;
    await request(app).post(path + '/signature').set('Cookie', cookie).expect(200);
    const result = await save().expect(200);
    assert.ok(result.body.data[field].startsWith('https://res.cloudinary.com/'));
    await request(app).delete(path).set('Cookie', cookie).expect(200);
    assert.deepEqual(removed, [fields.public_id, 'old', publicId]);
  });
}

test('class deletion cleans up the owned thumbnail', async t => {
  const cookie = login(t, 'teacher');
  t.mock.method(Class, 'findOneAndDelete', filter => {
    assert.deepEqual(filter, { _id: classId, teacher: userId });
    return { select: async () => ({ thumbnailPublicId: 'owned' }) };
  });
  const destroy = t.mock.method(cloud.uploader, 'destroy', async () => {});
  await request(app).delete('/api/classes/' + classId).set('Cookie', cookie).expect(200);
  assert.equal(destroy.mock.calls[0].arguments[0], 'owned');
});

test('editing a class to use an external thumbnail removes the previous managed image', async t => {
  const cookie = login(t, 'teacher');
  const thumbnail = 'https://example.org/new.jpg';
  let current = 'https://example.org/old.jpg';
  t.mock.method(Class, 'findOne', async () => ({ thumbnail: current }));
  t.mock.method(Class, 'findOneAndUpdate', async (filter, update) => {
    assert.deepEqual(filter, { _id: classId, teacher: userId, thumbnail: current });
    assert.equal(update.$unset.thumbnailPublicId, 1);
    current = update.$set.thumbnail;
    return { thumbnailPublicId: 'previous' };
  });
  const destroy = t.mock.method(cloud.uploader, 'destroy', async () => {});
  const response = await request(app).patch('/api/classes/' + classId)
    .set('Cookie', cookie).send({ thumbnail }).expect(200);
  assert.equal(response.body.data.thumbnail, thumbnail);
  assert.equal(destroy.mock.calls[0].arguments[0], 'previous');
});
