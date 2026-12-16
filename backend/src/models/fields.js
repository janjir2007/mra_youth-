const { DataTypes } = require('sequelize');

module.exports = {
  str: (def = '') => ({ type: DataTypes.STRING, allowNull: false, defaultValue: def }),
  text: () => ({ type: DataTypes.TEXT, allowNull: false, defaultValue: '' }),
  bool: (def) => ({ type: DataTypes.BOOLEAN, allowNull: false, defaultValue: def }),
  need: (type = DataTypes.STRING) => ({ type, allowNull: false }),
  int: (def) => ({ type: DataTypes.INTEGER, allowNull: false, ...(def !== undefined && { defaultValue: def }) }),
  maybeInt: () => ({ type: DataTypes.INTEGER, allowNull: true }),
  // ENUM биш STRING: Postgres ENUM нь sync({ alter: true })-тэй тааруу ажилладаг
  oneOf: (values, def) => ({
    type: DataTypes.STRING,
    allowNull: false,
    ...(def !== undefined && { defaultValue: def }),
    validate: { isIn: [values] },
  }),
};
