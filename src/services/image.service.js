import { randomUUID } from 'node:crypto';
import cloudinary from '../config/cloudinary.js';

const formats = ['jpg', 'jpeg', 'png', 'webp'];
const maxBytes = 5 * 1024 * 1024;

function fail(statusCode, message) {
  throw Object.assign(new Error(message), { statusCode });
}

export function signImage(folder) {
  const { cloud_name, api_key, api_secret } = cloudinary.config();
  if (!cloud_name || !api_key || !api_secret) {
    fail(503, 'Cloudinary image uploads are not configured.');
  }
  const params = {
    timestamp: Math.floor(Date.now() / 1000),
    public_id: folder + '/' + randomUUID(),
    overwrite: 'false',
    allowed_formats: formats.join(','),
  };
  return {
    uploadUrl: 'https://api.cloudinary.com/v1_1/' + cloud_name + '/image/upload',
    maxBytes,
    fields: {
      ...params,
      api_key,
      signature: cloudinary.utils.api_sign_request(params, api_secret),
    },
  };
}

export async function verifyImage(publicId, width, height) {
  let asset;
  try {
    asset = await cloudinary.api.resource(publicId, {
      resource_type: 'image', type: 'upload',
    });
  } catch (error) {
    if (error.http_code === 404 || error.error?.http_code === 404) {
      fail(404, 'Uploaded image not found.');
    }
    fail(502, 'Unable to verify the Cloudinary image.');
  }
  if (asset.public_id !== publicId || asset.resource_type !== 'image' ||
      asset.type !== 'upload' || !formats.includes(asset.format) ||
      !Number.isSafeInteger(asset.bytes) || asset.bytes <= 0 ||
      asset.bytes > maxBytes || !Number.isSafeInteger(asset.version)) {
    await removeImage(publicId);
    fail(400, 'Expected a JPG, PNG or WebP image up to 5 MB.');
  }
  return cloudinary.url(publicId, {
    secure: true, version: asset.version, width, height,
    crop: 'fill', gravity: 'auto', quality: 'auto', fetch_format: 'auto',
  });
}

export async function removeImage(publicId) {
  if (!publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image', invalidate: true,
    });
  } catch {
    console.warn('Cloudinary image cleanup failed for', publicId);
  }
}
