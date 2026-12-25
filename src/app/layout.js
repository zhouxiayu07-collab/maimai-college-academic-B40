import './globals.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import '@fontsource/barlow/900.css';
import '@fontsource/barlow/700-italic.css';
import '@fontsource/barlow/800-italic.css';
import '@fontsource/barlow/900-italic.css';
import CapacitorBackHandler from '@/components/CapacitorBackHandler';

export const metadata = {
    title: 'USST · 上理DX',
    description: 'USST · 上理DX — 上海理工大学课表跑图与舞萌风格 B40 成绩海报生成器',
}

export const viewport = {
    width: 'device-width',
    initialScale: 1,
    maximumScale: 1,
    userScalable: false,
    viewportFit: 'cover',
    themeColor: '#1e293b',
}

export default function RootLayout({children}) {
    return (
        <html lang="zh-CN">
        <body>
            <CapacitorBackHandler />
            {children}
        </body>
        </html>
    )
}
