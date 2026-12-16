const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const { ACTIVITY_KINDS } = require('../config/constants');
const { need, str, text, bool, oneOf, maybeInt } = require('./fields');

// HTML-ийн events, courses, workshops, meetings нэг хүснэгтэд.
// event.kind → category, teacher / engineer → host.
module.exports = sequelize.define('Activity', {
  // HTML-ийн id ('e-ml' г.м). Зөвхөн seed-ийг давтан ажиллуулахад хэрэглэнэ.
  code: { type: DataTypes.STRING, allowNull: true },
  kind: oneOf(ACTIVITY_KINDS),
  title: need(),
  category: str(),
  description: text(),
  host: str(),
  company: str(),
  date: need(DataTypes.DATEONLY),
  // Бүртгэл хаагдах өдөр. Тэр өдөр өөрөө нээлттэй хэвээр.
  deadline: { type: DataTypes.DATEONLY, allowNull: true },
  time: str(),
  days: maybeInt(),
  place: str(),
  capacity: { type: DataTypes.INTEGER, allowNull: false, validate: { min: 1 } },
  topics: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  image: str(),
  published: bool(true),
  // null = ганцаарчилсан, 2+ = багаар (баг бүр teamSize суудал эзэлнэ)
  teamSize: { type: DataTypes.INTEGER, allowNull: true, validate: { min: 2 } },
}, {
  indexes: [
    { unique: true, name: 'activities_code_uq', fields: ['code'] },
    { name: 'activities_kind_idx', fields: ['kind'] },
    { name: 'activities_date_idx', fields: ['date'] },
  ],
});
