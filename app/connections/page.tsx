import{redirect}from'next/navigation';import{database}from'@/lib/supabase';import{WorkspaceHeader}from'../workspace-header';import{AiConnections}from'./connections';
export const dynamic='force-dynamic';export const metadata={title:'AI 连接 · CheeseCool',robots:{index:false,follow:false}};
export default async function Connections(){const db=await database(),{data:{user}}=await db.auth.getUser();if(!user)redirect('/login');return <><WorkspaceHeader account={{email:user.email}}/><AiConnections/></>;}
