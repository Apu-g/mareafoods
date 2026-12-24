import test from 'node:test';
import assert from 'node:assert/strict';
import {filterProducts} from '../components/shop-filter.ts';

const product=(id,name,category,format,price=0,active=true)=>({id,name,category,categoryName:category,imageIndex:0,description:'Premium seafood',format,price,active});
const products=[
 product('a','Black Tiger Prawn','shrimp','IQF · Block frozen',220),
 product('b','Vannamei Prawn','shrimp','Individually quick-frozen',100),
 product('c','Cáñón Squid','cephalopods','Block frozen',0),
 product('d','Fish Fingers','ready','Frozen',300),
 product('e','Inactive','shrimp','IQF',1,false)
];
const defaults={category:'all',query:'',formatGroup:'all',sort:'catalog',savedOnly:false,saved:[]};
const ids=(filters={})=>filterProducts(products,{...defaults,...filters}).map(p=>p.id);
test('inactive products never enter catalogue results; original order retained',()=>assert.deepEqual(ids(),['a','b','c','d']));
test('category, format, search and saved compose without losing matches',()=>{
 assert.deepEqual(ids({category:'shrimp',formatGroup:'iqf',query:'PRAWN tiger',savedOnly:true,saved:['a','c']}),['a']);
 assert.deepEqual(ids({formatGroup:'iqf'}),['a','b']);
 assert.deepEqual(ids({formatGroup:'block'}),['a','c']);
 assert.deepEqual(ids({formatGroup:'ready'}),['d']);
 assert.deepEqual(ids({query:'canon squid'}),['c']);
 assert.deepEqual(ids({category:'shrimp',query:'squid'}),[]);
});
test('price-on-request is after priced products in either price order',()=>{
 assert.deepEqual(ids({sort:'price-asc'}),['b','a','d','c']);
 assert.deepEqual(ids({sort:'price-desc'}),['d','a','b','c']);
 assert.deepEqual(ids({sort:'az'}),['a','c','d','b']);
 assert.deepEqual(products.map(p=>p.id),['a','b','c','d','e']);
});
test('empty inventory and stale wishlist references stay empty',()=>assert.deepEqual(filterProducts([],{...defaults,savedOnly:true,saved:['missing']}),[]));
