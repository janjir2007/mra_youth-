const sequelize = require('../config/database');
const { MEMBER_STATUSES, TIERS } = require('../config/constants');
const { need, str, oneOf, maybeInt } = require('./fields');
const { tokenVersionField, addSecret } = require('./account');

const Member = sequelize.define('Member', {
  name: need(),
  phone: need(),
  pinHash: need(),
  role: need(),
  company: str(),
  city: need(),
  // Анх батлахад Counter-оос олгоно. Дахин ашиглагдахгүй (members/approve).
  memberNo: maybeInt(),
  tier: oneOf(TIERS, 'basic'),
  status: oneOf(MEMBER_STATUSES, 'pending'),
  tokenVersion: tokenVersionField(),
}, {
  indexes: [
    { unique: true, name: 'members_phone_uq', fields: ['phone'] },
    // NULL олон байж болно (батлагдаагүй гишүүд)
    { unique: true, name: 'members_member_no_uq', fields: ['member_no'] },
    { name: 'members_status_idx', fields: ['status'] },
  ],
});

addSecret(Member, { hashField: 'pinHash', set: 'setPin', check: 'checkPin' });
module.exports = Member;
