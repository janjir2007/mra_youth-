const bcrypt = require('bcryptjs');
const { DataTypes } = require('sequelize');

// JWT дотор хадгалагдана. Нэмэгдмэгц өмнөх бүх token хүчингүй болно.
exports.tokenVersionField = () => ({ type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 });

// Admin (нууц үг) болон Member (PIN) хоёрын нийтлэг зүйл.
// hashField солигдох бүрд (аль замаас ч) tokenVersion нэмэгдэж, бусад төхөөрөмж гарна.
// revokeWhen: нэмэлт нөхцөл (жишээ нь админыг идэвхгүй болгох)
exports.addSecret = (Model, { hashField, set, check, revokeWhen = () => false }) => {
  Model.beforeUpdate((user) => {
    if (user.changed(hashField) || revokeWhen(user)) {
      user.tokenVersion = user.previous('tokenVersion') + 1;
    }
  });
  Model.prototype[set] = async function (plain) {
    this[hashField] = await bcrypt.hash(plain, 10);
  };
  Model.prototype[check] = function (plain) {
    return bcrypt.compare(plain, this[hashField]);
  };
  Model.prototype.toJSON = function () {
    const data = { ...this.get({ plain: true }) };
    delete data[hashField];
    delete data.tokenVersion;
    return data;
  };
};
