import {sqliteTable, text, integer, index} from "drizzle-orm/sqlite-core";
export const captains=sqliteTable("captains",{
 id:text("id").primaryKey(),
 name:text("name").notNull(),
 flag:text("flag").notNull(),
 containers:integer("containers").notNull().default(0),
 updated:integer("updated").notNull().default(0),
 receipt:text("receipt")
},t=>[index("captains_ranking").on(t.containers,t.updated,t.id)]);

