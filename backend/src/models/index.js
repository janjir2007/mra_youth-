const sequelize = require('../config/database');
const Activity = require('./Activity');
const Admin = require('./Admin');
const Counter = require('./Counter');
const History = require('./History');
const Member = require('./Member');
const Partner = require('./Partner');
const Registration = require('./Registration');

const link = (name, onDelete) => ({ foreignKey: { name, allowNull: false }, onDelete });

// Гишүүн устахад бүртгэлүүд нь хамт устна
Member.hasMany(Registration, { as: 'registrations', ...link('memberId', 'CASCADE') });
Registration.belongsTo(Member, { as: 'member', ...link('memberId', 'CASCADE') });

// Бүртгэлтэй үйл ажиллагааг устгахгүй (нуух ёстой)
Activity.hasMany(Registration, { as: 'registrations', ...link('activityId', 'RESTRICT') });
Registration.belongsTo(Activity, { as: 'activity', ...link('activityId', 'RESTRICT') });

module.exports = { sequelize, Activity, Admin, Counter, History, Member, Partner, Registration };
