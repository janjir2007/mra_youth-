const sequelize = require('../config/database');
const { need, str, text, bool } = require('./fields');
const { DataTypes } = require('sequelize');

module.exports = sequelize.define('Partner', {
  name: need(),
  kind: str(),
  discount: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, validate: { min: 0, max: 100 } },
  description: text(),
  published: bool(true),
});
