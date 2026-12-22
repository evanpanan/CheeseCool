import {LanguageSync} from './language';
import {languageBootstrap} from '@/lib/language';
import './language.css';
import type { Metadata, Viewport } from 'next';
import { siteMetadata, siteStructuredData } from '@/lib/site-metadata';
import { appearanceBootstrap } from '@/lib/appearance';
import './globals.css';
import './appearance.css';
import './interaction.css';
import './intelligence.css';
import './header-controls.css';
import './account-menu.css';
import './product-system.css';
import './workspace-interactions.css';
import './mobile-app.css';
import './voice-panel.css';
import './connection-discoveries.css';
import {productDesignCss} from '@/lib/design-system';
import {ProductValidation} from './product-validation';
import { SessionMotion } from './session-motion';

export const metadata: Metadata = siteMetadata();

export const viewport: Viewport = {
  themeColor: '#FFFFFF',
  colorScheme: 'light dark',
  viewportFit: 'cover',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const structured=siteStructuredData();
  return <html lang="zh-CN" suppressHydrationWarning>
    <head><style id="cheesecool-design-system" dangerouslySetInnerHTML={{__html:productDesignCss}}/><script dangerouslySetInnerHTML={{ __html: languageBootstrap+appearanceBootstrap }}/>{structured && <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,'\\u003c')}}/>}</head>
    <body><LanguageSync/>{children}<SessionMotion/><ProductValidation/></body>
  </html>;
}
