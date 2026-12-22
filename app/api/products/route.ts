import {getProducts} from '@/lib/products-server';
import {NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export async function GET(){return NextResponse.json({products:await getProducts()},{headers:{'Cache-Control':'no-store'}})}
