export class BodyTooLarge extends Error {}

// Reject length headers early and enforce the same cap even for chunked bodies.
export async function readLimitedBody(req:Request,maxBytes:number):Promise<ArrayBuffer>{
 const declared=req.headers.get('content-length');
 if(declared&&Number(declared)>maxBytes)throw new BodyTooLarge();
 if(!req.body)return new ArrayBuffer(0);
 const reader=req.body.getReader(),chunks:Uint8Array[]=[];
 let size=0;
 try{
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   size+=value.byteLength;
   if(size>maxBytes){
    await reader.cancel().catch(()=>{});
    throw new BodyTooLarge();
   }
   chunks.push(value);
  }
 }finally{reader.releaseLock()}
 const bytes=new Uint8Array(size);
 let offset=0;
 for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength}
 return bytes.buffer;
}
