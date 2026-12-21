'use client';
import {LanguageSwitch,useText} from './language';
import Link from 'next/link';
import './workspace-create.css';
import {CollectionShareButton} from './collection-share-panel';
import { ThemeSwitch } from './theme-switch';
import { Brand } from './icons';
import { AccountMenu, type AccountMenuProps } from './account-menu';

export function WorkspaceHeader({ account, workspace, context }: { account?: AccountMenuProps; workspace?: boolean; context?: 'writing' }) {
  const tr=useText();
  return <header className={account ? 'topbar workspace-topbar' : 'topbar'}>
    <div className="frame topbar-inner">
      {account ? <>
        <Link className="workspace-brand" href="/"><Brand/></Link>
        {!workspace && context!=='writing' && <Link className="workspace-home" href="/">{tr("芝士库")}</Link>}
        <div className="workspace-header-actions">{context!=='writing'&&<><Link href="/write" className="workspace-create app-icon-button" aria-label={tr("新建芝士与专题")} title={tr("新建芝士与专题")}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"><path d="M12 5v14M5 12h14"/></svg></Link><CollectionShareButton/></>}<ThemeSwitch/><AccountMenu {...account}/></div>
      </> : <>
        <Link href="/"><Brand/></Link>
        <div className="workspace-header-actions"><LanguageSwitch/><ThemeSwitch/></div>
      </>}
    </div>
  </header>;
}
