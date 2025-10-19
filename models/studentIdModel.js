import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";

export const StudentId = sequelize.define("StudentId", {
  studentId: { type: DataTypes.STRING, allowNull: false, unique: true },
  // optional metadata
  course: { type: DataTypes.STRING, allowNull: true }
});

export { sequelize };
