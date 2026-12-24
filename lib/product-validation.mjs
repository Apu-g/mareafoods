// Both the bundled catalogue and admin-created slug IDs use this contract.
export const PRODUCT_ID_PATTERN=/^[a-z0-9][a-z0-9-]{1,59}$/;

export function parseStartingPrice(value){
 const text=String(value??'').trim();
 if(text==='')return 0; // price on request
 if(!/^\d+(?:\.\d{1,2})?$/.test(text))return null;
 const price=Number(text);
 return Number.isFinite(price)&&price>=0&&price<=10_000_000?price:null;
}
