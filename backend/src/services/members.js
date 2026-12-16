const { sequelize, Counter, Member } = require('../models');
const { MEMBER_NO_COUNTER } = require('../config/constants');
const { conflict, notFound } = require('./errors');

// Гишүүний мөрийг түгжиж өөрчилнө: зэрэг ирсэн 2 шийдвэр бие биеийг дарахгүй
const withMemberLock = (id, work) => sequelize.transaction(async (transaction) => {
  const member = await Member.findByPk(id, { lock: transaction.LOCK.UPDATE, transaction });
  if (!member) throw notFound('Гишүүн олдсонгүй.');
  return work(member, transaction);
});

// Дараагийн дугаар. Counter мөрийг түгжих тул зэрэг батлахад ижил дугаар гарахгүй.
// Гишүүн устсан ч counter буурахгүй → дугаар дахин ашиглагдахгүй.
async function nextMemberNo(transaction) {
  const counter = await Counter.findByPk(MEMBER_NO_COUNTER, { lock: transaction.LOCK.UPDATE, transaction });
  if (!counter) throw new Error('Counter мөр алга. npm run migrate ажиллуулна уу.');
  counter.value += 1;
  await counter.save({ transaction });
  return counter.value;
}

// Анх батлахад дугаар олгоно. Татгалзаад дахин баталсан гишүүн хуучин дугаараа хадгална.
const approveMember = (id) => withMemberLock(id, async (member, transaction) => {
  if (member.status === 'approved') throw conflict('Энэ гишүүн аль хэдийн батлагдсан байна.');
  if (member.memberNo == null) member.memberNo = await nextMemberNo(transaction);
  member.status = 'approved';
  return member.save({ transaction });
});

const rejectMember = (id) => withMemberLock(id, async (member, transaction) => {
  if (member.status === 'rejected') throw conflict('Энэ гишүүний хүсэлтээс аль хэдийн татгалзсан байна.');
  member.status = 'rejected';
  return member.save({ transaction });
});

module.exports = { approveMember, rejectMember, withMemberLock };
