const path = require('path');
// Аль хэдийн тавигдсан орчны хувьсагчийг (жишээ нь тест дэх DB_NAME) .env дарж бичихгүй
require('dotenv').config({ path: path.join(__dirname, '../../.env'), quiet: true });

module.exports = {
  port: Number(process.env.PORT) || 4200,
  jwtSecret: process.env.JWT_SECRET,
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
  // Таслалаар тусгаарласан жагсаалт. Хоосон бол бүх origin-ийг зөвшөөрнө.
  corsOrigins: (process.env.CORS_ORIGIN || '').split(',').map((o) => o.trim()).filter(Boolean),
  uploadDir: process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(__dirname, '../../uploads'),
  // "Өнөөдөр", бүртгэлийн хугацааг үргэлж Улаанбаатарын цагаар тооцно (серверийн цагийн бүсээс үл хамаарна)
  timeZone: 'Asia/Ulaanbaatar',
};
