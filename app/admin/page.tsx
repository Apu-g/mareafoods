import type {Metadata} from 'next';
import {adminConfigured,adminSetupHint,isAdmin} from '@/lib/admin-auth';
import {databaseConfigured} from '@/lib/db';
import AdminClient from '@/components/AdminClient';
import './admin.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Store dashboard',robots:{index:false,follow:false}};
export default async function AdminPage(){
 return <AdminClient initialAuth={await isAdmin()} configured={adminConfigured()} setupHint={adminSetupHint()} dbReady={databaseConfigured()}/>;
}
