import { DataTypes } from "sequelize";
import { sequelize } from "./db.js";

// Student-specific subjects: owned by a student (userId required)
export const StudentSubject = sequelize.define('StudentSubject', {
  userId: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING, allowNull: false },
  code: { type: DataTypes.STRING, allowNull: true },
  units: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 3 },
  day: { type: DataTypes.STRING, allowNull: true },
  start_time: { type: DataTypes.STRING, allowNull: true },
  end_time: { type: DataTypes.STRING, allowNull: true },
  room: { type: DataTypes.STRING, allowNull: true },
  instructor: { type: DataTypes.STRING, allowNull: true }
}, { tableName: 'StudentSubjects' });

// Admin-managed subjects: global list that admins manage (userId optional)
export const AdminSubject = sequelize.define('AdminSubject', {
  userId: { type: DataTypes.INTEGER, allowNull: true },
  name: { type: DataTypes.STRING, allowNull: false },
  code: { type: DataTypes.STRING, allowNull: true },
  units: { type: DataTypes.INTEGER, allowNull: true, defaultValue: 3 },
  day: { type: DataTypes.STRING, allowNull: true },
  start_time: { type: DataTypes.STRING, allowNull: true },
  end_time: { type: DataTypes.STRING, allowNull: true },
  room: { type: DataTypes.STRING, allowNull: true },
  instructor: { type: DataTypes.STRING, allowNull: true }
}, { tableName: 'AdminSubjects' });

export default { StudentSubject, AdminSubject };
