import Link from 'next/link';
import {WorkspaceHeader} from '@/app/workspace-header';
export default function Unavailable(){return <><WorkspaceHeader/><main className="frame app-state shared-unavailable"><h1>分享不存在或已关闭</h1><p>可以联系分享者获取新的链接。</p><Link className="app-action" href="/">打开 CheeseCool</Link></main></>;}
