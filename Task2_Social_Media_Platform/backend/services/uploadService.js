const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const { detectImageType } = require('../middleware/upload');
const AppError = require('../utils/AppError');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');

function uploadToCloudinary(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `socialconnect/${folder}`,
        resource_type: 'image',
        transformation: [{ quality: 'auto', fetch_format: 'auto' }]
      },
      (error, result) => {
        if (error) {
          return reject(error);
        }
        return resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

async function saveImage(file, folder = 'general') {
  if (!file || !file.buffer) {
    return '';
  }

  const detectedExt = detectImageType(file.buffer);
  if (!detectedExt) {
    throw new AppError('Invalid or corrupted image file. Upload a valid JPEG, PNG, WebP, or GIF.', 400);
  }

  if (isCloudinaryConfigured()) {
    try {
      return await uploadToCloudinary(file.buffer, folder);
    } catch (err) {
      throw new AppError(`Cloud image upload failed: ${err.message}`, 502);
    }
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const safeFolder = folder.replace(/[^a-z0-9_-]/gi, '');
  const filename = `${safeFolder}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detectedExt}`;
  const targetPath = path.join(UPLOADS_DIR, filename);
  await fs.writeFile(targetPath, file.buffer);
  return `/uploads/${filename}`;
}

async function deleteLocalImageIfOwned(imageUrl) {
  if (!imageUrl || typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) {
    return;
  }
  const filename = path.basename(imageUrl);
  if (!filename || filename === '.gitkeep') {
    return;
  }
  const filePath = path.join(UPLOADS_DIR, filename);
  const resolved = path.resolve(filePath);
  if (!resolved.startsWith(path.resolve(UPLOADS_DIR))) {
    return;
  }
  try {
    await fs.unlink(resolved);
  } catch {
    // Ignore missing files during cleanup
  }
}

module.exports = {
  saveImage,
  deleteLocalImageIfOwned
};
