const multer = require('multer');

function uniqueMessage(err) {
  const fields = Object.keys(err.fields || {}).join(',');
  if (fields.includes('username')) return 'Энэ нэвтрэх нэр бүртгэлтэй байна.';
  if (fields.includes('phone')) return 'Энэ утасны дугаар аль хэдийн бүртгэгдсэн байна.';
  if (fields.includes('member_id')) return 'Энэ гишүүн энэ арга хэмжээнд аль хэдийн бүртгүүлсэн байна.';
  if (fields.includes('team_name')) return 'Ийм нэртэй баг энэ арга хэмжээнд аль хэдийн бүртгэгдсэн байна.';
  return 'Ийм мэдээлэл аль хэдийн бүртгэлтэй байна.';
}

function status(err) {
  if (err instanceof multer.MulterError) {
    return err.code === 'LIMIT_FILE_SIZE'
      ? [400, 'Зургийн хэмжээ 5MB-аас хэтрэхгүй.']
      : [400, 'Зураг илгээх хүсэлт буруу байна.'];
  }
  if (err.type === 'entity.parse.failed') return [400, 'JSON бүтэц буруу байна.'];
  if (err.type === 'entity.too.large') return [413, 'Илгээсэн мэдээлэл хэт том байна.'];
  switch (err.name) {
    case 'SequelizeUniqueConstraintError':
      return [409, uniqueMessage(err)];
    case 'SequelizeForeignKeyConstraintError':
      return [409, 'Холбоотой мэдээлэл байгаа тул энэ үйлдлийг хийх боломжгүй.'];
    // ON DELETE RESTRICT-ийн зөрчил (23001)-ийг Sequelize ерөнхий DatabaseError гэж өгдөг
    case 'SequelizeDatabaseError':
      if (err.original?.code === '23001') return [409, 'Холбоотой мэдээлэл байгаа тул энэ үйлдлийг хийх боломжгүй.'];
      break;
    case 'SequelizeValidationError':
      return [400, 'Илгээсэн мэдээлэл буруу байна.'];
    default:
  }
  if (err.status >= 400 && err.status < 500) {
    // Монгол бус (express, body-parser г.м-ийн) мессежийг гаргахгүй
    return [err.status, /[а-яөү]/i.test(err.message) ? err.message : 'Хүсэлт буруу байна.'];
  }
  return [500, 'Серверийн алдаа гарлаа. Дахин оролдоно уу.'];
}

// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  const [code, message] = status(err);
  if (code === 500) console.error(err);
  if (res.headersSent) return next(err);
  res.status(code).json({ message });
};
