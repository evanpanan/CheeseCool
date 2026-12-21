'use client';
import {useText} from './language';
import { BrandLoader } from './brand-loader';
export default function Loading() {
  const tr=useText();return <main className="app-state" role="status"><BrandLoader/><p>{tr("正在加载你的空间…")}</p></main>;
}
