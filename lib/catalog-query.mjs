// Read-only compatibility for a database whose supply_type migration has not
// been applied. This returns authoritative old rows (only frozen); it never
// returns bundled demo products, and write paths never use this helper.
/**
 * @template T
 * @param {(sql:string)=>Promise<T[]>} query
 * @param {string} sql
 * @returns {Promise<T[]>}
 */
export async function readCatalogRows(query,sql){
 try{return await query(sql)}
 catch(error){
  if(!error||error.code!=='42703'||!sql.includes('supply_type'))throw error;
  return query(sql.replace('supply_type',"'frozen'::text as supply_type"));
 }
}
