import { readFile,readdir } from "node:fs/promises";
import type { PGlite } from "@electric-sql/pglite";

export async function migrateTestDatabase(db:PGlite){
  const root="prisma/migrations";
  const entries=await readdir(root,{withFileTypes:true});
  for(const entry of entries.filter(entry=>entry.isDirectory()).sort((a,b)=>a.name.localeCompare(b.name))){
    await db.exec(await readFile(root+"/"+entry.name+"/migration.sql","utf8"));
  }
}
