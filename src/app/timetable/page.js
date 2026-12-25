'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function TimetableRedirectPage() {
    const router = useRouter();
    useEffect(() => {
        router.replace('/');
    }, [router]);
    return <div className="min-h-screen w-full b40-sky-bg" />;
}
