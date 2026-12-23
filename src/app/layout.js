import './globals.css';
import '@fontsource/barlow/700.css';
import '@fontsource/barlow/800.css';
import '@fontsource/barlow/900.css';
import '@fontsource/barlow/700-italic.css';
import '@fontsource/barlow/800-italic.css';
import '@fontsource/barlow/900-italic.css';
import CapacitorBackHandler from '@/components/CapacitorBackHandler';

export const metadata = {
    title: 'TJU · ACADEMIC B40',
    description: 'TJU · ACADEMIC B40 — 同济大学成绩查询与舞萌风格 B40 成图生成器',
};

export default function RootLayout({ children }) {
    return (
        <html lang="zh-CN">
        <body>
            <CapacitorBackHandler />
            {children}
        </body>
        </html>
    );
}
