const sequelize = require('../config/database');
const { need, text, int } = require('./fields');

module.exports = sequelize.define('History', {
  // Текст: "2013" эсвэл "2013–2015" байж болно
  year: need(),
  title: need(),
  text: text(),
  sortOrder: int(0),
}, { tableName: 'history' });
