const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const { uploadDir } = require('../config/env');
const { bad } = require('../services/errors');

fs.mkdirSync(uploadDir, { recursive: true });

const receive = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single('image');

// Файлын нэр, mimetype-д итгэхгүй; эхний байтуудаар нь төрлийг танина
function extension(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return '.jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return '.png';
  if (buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') return '.webp';
  return null;
}

async function saveImage(file) {
  if (!file) throw bad('Зураг сонгоно уу (image талбар).');
  const ext = extension(file.buffer);
  if (!ext) throw bad('Зөвхөн JPG, PNG, WEBP зураг оруулна.');
  const name = crypto.randomUUID() + ext;
  await fs.promises.writeFile(path.join(uploadDir, name), file.buffer);
  return `/uploads/${name}`;
}

// Зөвхөн upload хийсэн файлыг устгана (бэлэн баннерын нэр 'mlbb' г.м-ийг биш)
async function removeImage(url) {
  if (typeof url === 'string' && url.startsWith('/uploads/')) {
    await fs.promises.rm(path.join(uploadDir, path.basename(url)), { force: true });
  }
}

module.exports = { receive, saveImage, removeImage };
