import {test} from 'node:test';import assert from 'node:assert/strict';import {inquirySchema} from '../lib/inquiry.mjs';import {readFile} from 'node:fs/promises';
const valid={name:'Test Customer',phone:'+91 9999999999',items:[{id:'marine-1',quantity:2,unit:'kg'}],requestId:'a4041ee2-6370-4010-8f49-d7da81c6e6cd'};
test('valid RFQ',()=>assert.equal(inquirySchema.safeParse(valid).success,true));
test('reject oversized and invalid quantities',()=>{for(const quantity of [0,1001,1.2,-1])assert.equal(inquirySchema.safeParse({...valid,items:[{...valid.items[0],quantity}]}).success,false)});
test('reject nested/operator payload and duplicate product',()=>{assert.equal(inquirySchema.safeParse({...valid,name:{$ne:''}}).success,false);assert.equal(inquirySchema.safeParse({...valid,items:[...valid.items,...valid.items]}).success,false)});
test('catalog has all six categories and thirty offers',async()=>{const categories=JSON.parse(await readFile(new URL('../lib/catalog.json',import.meta.url),'utf8'));assert.equal(categories.length,6);assert.equal(categories.flatMap(c=>c.products).length,30)});
