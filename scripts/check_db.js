import { sequelize } from "../models/db.js";
import { User } from "../models/userModel.js";
import { StudentId } from "../models/studentIdModel.js";
import { AdminId } from "../models/adminIdModel.js";

async function main(){
  try{
    await sequelize.authenticate();
    console.log('✅ Connected to DB');
    const qi = sequelize.getQueryInterface();
    const tables = await qi.showAllTables();
    console.log('Tables in database:', tables);

    const userCount = await User.count();
    const studentCount = await StudentId.count();
    const adminCount = await AdminId.count();
    console.log('Row counts -> Users:', userCount, 'StudentIds:', studentCount, 'AdminIds:', adminCount);

    const users = await User.findAll({ limit: 10 });
    console.log('Sample Users (up to 10):');
    users.forEach(u => console.log(u.toJSON()));
  } catch (err){
    console.error('DB check error:', err);
    process.exit(1);
  } finally{
    await sequelize.close();
    process.exit(0);
  }
}

main();
