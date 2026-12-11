import {ApiError} from './knowledge-api';
import {bookmarkTitleInput} from './bookmark-title-input';
export function bookmarkTitle(value:unknown){
 try{return bookmarkTitleInput(value);}catch(error){throw new ApiError(400,error instanceof Error?error.message:'请输入标题');}
}
