import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";

export const AdminId = sequelize.define("AdminId", {
  adminId: { type: DataTypes.STRING, allowNull: false, unique: true },
  note: { type: DataTypes.STRING, allowNull: true }
});

export { sequelize };
