import test from 'node:test';
import assert from 'node:assert/strict';
import {getBasketType,normalizeMobile,publicPhotoUrl,supplyType,validLead,whatsappLink,whatsappText} from '../components/shop-inquiry.ts';
const frozen={id:'a',name:'Shrimp',quantity:2,unit:'kg',supplyType:'frozen',photoPath:'/images/products/shrimp-2.webp'};
const fresh={id:'b',name:'Pomfret',quantity:4,unit:'kg',supplyType:'fresh',photoPath:'/api/media/photo.webp'};
test('validate contact format before the lead action is enabled',()=>{
 assert.equal(normalizeMobile('98765 43210'),'+919876543210');
 assert.equal(normalizeMobile('+91 (98765) 43210'),'+919876543210');
 assert.equal(normalizeMobile('0044 7700-900123'),'+447700900123');
 for(const n of ['12345678','+0 999999999','99++876543210','abc','9876',''])assert.equal(normalizeMobile(n),null);
 assert.equal(validLead('  ', '9876543210'),false);assert.equal(validLead('12345', '9876543210'),false);assert.equal(validLead('A\u0001B', '9876543210'),false);assert.equal(validLead('Aarav', '9876543210'),true)
});
test('mixed baskets and legacy records are classified correctly',()=>{
 assert.equal(supplyType(undefined),'frozen');assert.equal(supplyType('fresh'),'fresh');
 assert.equal(getBasketType([frozen]),'frozen');assert.equal(getBasketType([fresh]),'fresh');
 assert.equal(getBasketType([frozen,fresh]),'any');assert.equal(getBasketType([]),'any');
});
test('public photo links are HTTPS only and reject local/private hosts',()=>{
 assert.equal(publicPhotoUrl(frozen.photoPath,'https://marea.example'),'https://marea.example/images/products/shrimp-2.webp');
 for(const origin of ['http://127.0.0.1:3000','https://192.168.1.2','https://localhost','https://10.0.0.1'])assert.equal(publicPhotoUrl(frozen.photoPath,origin),null);
 assert.equal(publicPhotoUrl('javascript:alert(1)','https://marea.example'),null);
});
test('WhatsApp draft includes saved reference, lead details, basket and publicly available photos',()=>{
 const text=whatsappText({reference:'AB123456',name:'Aarav',phone:'9876543210',requestType:'any',requestText:'Need a fresh quote',message:'Bengaluru',items:[frozen,fresh],origin:'https://marea.example'});
 for(const fragment of ['AB123456','Aarav','+919876543210','Shrimp: 2 kg','Pomfret: 4 kg','https://marea.example/images/products/shrimp-2.webp','https://marea.example/api/media/photo.webp','Need a fresh quote','one day'])assert.ok(text.includes(fragment),fragment);
 const link=whatsappLink('918792668343',text,'AB123456');assert.equal(link.truncated,false);assert.equal(new URL(link.href).searchParams.get('text'),text);
 const tooLong=whatsappLink('918792668343','x'.repeat(9000),'AB123456');assert.equal(tooLong.truncated,true);assert.ok(tooLong.href.includes('AB123456'));
});
