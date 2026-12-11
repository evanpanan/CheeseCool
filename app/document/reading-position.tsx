'use client';
import {useEffect} from 'react';
import {trackReadingPosition} from '@/lib/reading-position';
export function ReadingPosition({userId,id,version}:{userId:string;id:string;version:string|null}){
 useEffect(()=>trackReadingPosition(window,userId,id,version),[userId,id,version]);return null;
}
