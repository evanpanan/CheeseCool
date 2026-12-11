import {apiUser,privateApiFailure} from '@/lib/knowledge-api';
import {libraryPage} from '@/lib/library-page';
export async function GET(request:Request){try{const{db,user}=await apiUser(request),result=await libraryPage(db,user.id,new URL(request.url).searchParams);return Response.json(result,{headers:{'Cache-Control':'private, no-store'}});}catch(e){return privateApiFailure(e);}}
