const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// name = 'memberNo': хамгийн сүүлд олгосон гишүүний дугаар. Гишүүн устсан ч буурахгүй.
module.exports = sequelize.define('Counter', {
  name: { type: DataTypes.STRING, primaryKey: true },
  value: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
});
