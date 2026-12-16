const sequelize = require('../config/database');
const { ADMIN_ROLES } = require('../config/constants');
const { need, bool, oneOf } = require('./fields');
const { tokenVersionField, addSecret } = require('./account');

// Unique-г indexes дотор өгнө: column дээрх unique:true нь alter бүрт давхар constraint үүсгэдэг
const Admin = sequelize.define('Admin', {
  name: need(),
  username: {
    ...need(),
    set(value) {
      this.setDataValue('username', String(value).trim().toLowerCase());
    },
  },
  passwordHash: need(),
  role: oneOf(ADMIN_ROLES, 'staff'),
  active: bool(true),
  tokenVersion: tokenVersionField(),
}, { indexes: [{ unique: true, name: 'admins_username_uq', fields: ['username'] }] });

addSecret(Admin, {
  hashField: 'passwordHash',
  set: 'setPassword',
  check: 'checkPassword',
  revokeWhen: (a) => a.changed('active') && !a.active,
});
module.exports = Admin;
