import 'server-only';
import {S3Client,PutObjectCommand,GetObjectCommand,DeleteObjectCommand} from '@aws-sdk/client-s3';

const g=globalThis as typeof globalThis & {mareaS3?:S3Client};
export const UPLOAD_BUCKET=process.env.MAREA_BUCKET||'uploads';
export function storageConfigured(){
 return Boolean((process.env.AWS_ENDPOINT_URL_S3||process.env.AWS_ENDPOINT_URL)&&process.env.AWS_ACCESS_KEY_ID&&process.env.AWS_SECRET_ACCESS_KEY);
}
export function s3(){
 if(!g.mareaS3){
  g.mareaS3=new S3Client({
   region:process.env.AWS_REGION||'ap-southeast-1',
   endpoint:process.env.AWS_ENDPOINT_URL_S3||process.env.AWS_ENDPOINT_URL,
   forcePathStyle:true,
   credentials:{
    accessKeyId:process.env.AWS_ACCESS_KEY_ID||'',
    secretAccessKey:process.env.AWS_SECRET_ACCESS_KEY||''
   }
  });
 }
 return g.mareaS3;
}
export async function putObject(key:string,body:Uint8Array,contentType:string){
 await s3().send(new PutObjectCommand({Bucket:UPLOAD_BUCKET,Key:key,Body:body,ContentType:contentType,CacheControl:'public, max-age=31536000, immutable'}));
}
export async function getObject(key:string){
 const res=await s3().send(new GetObjectCommand({Bucket:UPLOAD_BUCKET,Key:key}));
 const bytes=await res.Body?.transformToByteArray();
 if(!bytes)throw new Error('empty object');
 return {bytes,contentType:res.ContentType||'application/octet-stream'};
}
export async function deleteObject(key:string){
 await s3().send(new DeleteObjectCommand({Bucket:UPLOAD_BUCKET,Key:key}));
}
