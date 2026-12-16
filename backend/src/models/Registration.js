const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { REG_STATUSES } = require('../config/constants');
const { need, str, text, oneOf } = require('./fields');

// Давхардлын partial unique index-үүдийг migrate.js үүсгэнэ
module.exports = sequelize.define('Registration', {
  memberId: need(DataTypes.INTEGER),
  activityId: need(DataTypes.INTEGER),
  status: oneOf(REG_STATUSES, 'pending'),
  teamName: str(),
  // [{ name, gameId }], ахлагчийг оруулаад яг teamSize хүн
  players: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  adminNote: text(),
}, {
  indexes: [
    { name: 'registrations_activity_idx', fields: ['activity_id'] },
    { name: 'registrations_member_idx', fields: ['member_id'] },
    { name: 'registrations_status_idx', fields: ['status'] },
  ],
});
