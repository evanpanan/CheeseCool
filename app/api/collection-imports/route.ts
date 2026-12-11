import {apiUser,privateApiFailure} from '@/lib/knowledge-api';
import {importedCollection} from '@/lib/imported-collection';
export const maxDuration=60;
export async function GET(request:Request){try{const {db,user}=await apiUser(request),params=new URL(request.url).searchParams;const result=await importedCollection(db,user.id,params.get('token')||'',params.get('root')??undefined);return Response.json(result,{headers:{'Cache-Control':'private, no-store'}});}catch(e){return privateApiFailure(e);}}
