import type { Metadata } from 'next';
import '@fontsource/vazirmatn/arabic-400.css';
import '@fontsource/vazirmatn/arabic-500.css';
import '@fontsource/vazirmatn/arabic-700.css';
import '@fontsource/vazirmatn/arabic-900.css';
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import './globals.css';
import { WorkspaceProvider } from '../components/workspace-provider';
export const metadata:Metadata={title:{default:'مانی — Personal OS',template:'%s — Personal OS'},description:'Your ideas. Your time. Your own direction.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="fa" dir="rtl"><body><WorkspaceProvider>{children}</WorkspaceProvider></body></html>;}
