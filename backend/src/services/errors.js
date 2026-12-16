class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const bad = (message) => new ApiError(400, message);
const forbidden = (message) => new ApiError(403, message);
const notFound = (message = 'Мэдээлэл олдсонгүй.') => new ApiError(404, message);
const conflict = (message) => new ApiError(409, message);

module.exports = { ApiError, bad, forbidden, notFound, conflict };
