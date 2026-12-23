# StudyTrack API Documentation

Base URL:

```text
http://localhost:5000/api
```

Authentication is cookie-based. After login/register, the server sets `studytrack_token` as an httpOnly cookie.

## 1. Authentication

### POST `/auth/register`

Body:

```json
{
  "name": "Ayyappa",
  "email": "ayyappa@example.com",
  "password": "Password@123"
}
```

### POST `/auth/login`

Body:

```json
{
  "email": "ayyappa@example.com",
  "password": "Password@123"
}
```

### POST `/auth/logout`

Requires authentication.

### GET `/auth/me`

Requires authentication.

## 2. Topics CRUD

### GET `/topics`

Query parameters:

```text
search
subject
status
difficulty
page
limit
```

Example:

```text
/topics?search=react&subject=Frontend&page=1&limit=10
```

### POST `/topics`

Body:

```json
{
  "title": "React Hooks",
  "subject": "Frontend",
  "difficulty": "Intermediate",
  "description": "Learn useState and useEffect.",
  "progress": 20,
  "targetDate": "2026-10-10",
  "status": "In Progress"
}
```

### GET `/topics/:id`

### PATCH `/topics/:id`

Any subset of topic fields can be supplied.

### DELETE `/topics/:id`

## 3. Dashboard

### GET `/dashboard/overview`

Returns topic counts, average progress, topics due today and recently updated topics.

## 4. Settings

### GET `/settings`

### PATCH `/settings/profile`

```json
{
  "name": "Ayyappa Naik"
}
```

### PATCH `/settings/preferences`

```json
{
  "dailyGoal": 3,
  "preferredDifficulty": "Advanced"
}
```

### PATCH `/settings/notifications`

```json
{
  "emailUpdates": true,
  "studyReminders": false,
  "weeklySummary": true
}
```

## 5. AI Tutor

### POST `/ai/explain`

Body:

```json
{
  "question": "What is useMemo in React?",
  "topic": "React Hooks"
}
```

The endpoint requires a server-side `GEMINI_API_KEY`.

## Frontend fetch example

```ts
const response = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/topics`, {
  credentials: 'include',
  headers: {
    'Content-Type': 'application/json',
  },
});

const data = await response.json();
```

## Cloudinary profile pictures and class thumbnails

Use the existing authenticated session cookie for backend requests. Create the class first.
All roles can manage their own picture. Only the owning teacher can manage a class thumbnail.

| Image | Base path | Returned URL field | Delivery size |
| --- | --- | --- | --- |
| Profile | `/api/users/profile/image` | `profileImage` | 400 x 400 |
| Class | `/api/classes/:id/thumbnail` | `thumbnail` | 1280 x 720 |

1. POST to the base path plus `/signature` with an empty body. Only the latest signature for each target can be finalized.
2. POST multipart form data to `data.uploadUrl` with every entry in `data.fields` unchanged and the image as `file`. Send no backend cookie to Cloudinary.
3. PATCH the base path with JSON `{"publicId":"<Cloudinary public_id>"}`. Use the URL in the returned data or reload the profile or class through its existing GET endpoint.
4. DELETE the base path to clear the image. Replacement and deletion attempt to remove the previous managed asset. External URLs are never deleted.

Browser example (basePath is one of the paths above, with the actual class ID if applicable):

```js
async function uploadImage(basePath, file) {
  if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPG, PNG or WebP image up to 5 MB.');
  }
  const signed = await fetch(basePath + '/signature', { method: 'POST', credentials: 'include' });
  if (!signed.ok) throw new Error('Unable to start upload');
  const { data } = await signed.json();
  const form = new FormData();
  for (const [key, value] of Object.entries(data.fields)) form.append(key, value);
  form.append('file', file);
  const upload = await fetch(data.uploadUrl, { method: 'POST', body: form });
  if (!upload.ok) throw new Error('Image upload failed');
  const { public_id } = await upload.json();
  const saved = await fetch(basePath, {
    method: 'PATCH', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ publicId: public_id }),
  });
  if (!saved.ok) throw new Error('Unable to save image');
  return (await saved.json()).data;
}
```

The server checks size and format after direct upload. Images use public delivery URLs.
Abandoned uploads and failed cleanup attempts can leave unused assets in Cloudinary.
Configure CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET on the backend only.
