import {collectionExportStream} from '@/lib/collection-export-stream';
import {apiUser,privateApiFailure,jsonBody} from '@/lib/knowledge-api';
import {collectionMaterial,collectionScope} from '@/lib/collection-material';
import {formatBookmarkExport} from '@/lib/bookmark-export';
export const maxDuration=120;
export async function POST(request:Request){try{const{db,user}=await apiUser(request,true),body=await jsonBody(request),scope=collectionScope(body.scope||{kind:'items',ids:body.ids});if(body.stream===true)return await collectionExportStream(db,user.id,scope,request.signal);const bundle=await collectionMaterial(db,user.id,scope,true);return Response.json({text:formatBookmarkExport(bundle),count:bundle.items.length},{headers:{'Cache-Control':'private, no-store'}});}catch(error){return privateApiFailure(error);}}
