'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    getProfile,
    saveProfile,
    getStoredReport,
    saveStoredReport,
    clearStoredReport,
    getB50Prefs,
    saveB50Prefs,
    clearB50Prefs,
    getTimetableState,
    saveTimetableState,
    clearTimetableState,
} from '@/utils/storage';
import {
    isNativeMobile,
    clearNativeCookies,
    nativeRefreshGradesWithSession,
    nativeIdsLoginAndFetch,
} from '@/utils/mobileClient';
import { getSessionCreds, clearSessionCreds } from '@/utils/sessionCreds';
import { buildB50Data } from '@/utils/rating';
import { renderCourseJacketDataUrl } from '@/utils/b50Canvas';
import {
    buildWeeklyAreas,
    calcTermStartForWeek,
    computeDayTrackLayout,
    findActiveOrNextTarget,
    getLiveTimeInfo,
    getWeekSummaryList,
    pickRewardForCourse,
    renderAreaSceneSvg,
} from '@/utils/timetable';
import { DressModal, ChallengeAndTuneModal, AccountSyncModal } from '@/components/PlayerModals';
import CourseDetailTabCard from '@/components/CourseDetailTabCard';
import CourseJacketArt from '@/components/CourseJacketArt';
import ASSET_MANIFEST from '../../public/assets/manifest.json';

const isChallenge = (c) => Boolean(c && (c.challengeType === 'quiz' || c.challengeType === 'hw'));

const WEEK_GRID_BANDS = [
    { id: 'b1', label: '1-2', sub: '08:00' },
    { id: 'b2', label: '3-5', sub: '09:45' },
    { id: 'b3', label: '6-7', sub: '13:00' },
    { id: 'b4', label: '8-10', sub: '14:45' },
    { id: 'b5', label: '11-13', sub: '18:00' },
];

function getCourseBandIndex(course) {
    const m = String(course?.slot || '').match(/(\d+)/);
    if (m) {
        const s = Number(m[1]);
        if (s <= 2) return 0;
        if (s <= 5) return 1;
        if (s <= 7) return 2;
        if (s <= 10) return 3;
        return 4;
    }
    const tm = String(course?.time || '').match(/(\d{1,2}):(\d{2})/);
    if (tm) {
        const mins = Number(tm[1]) * 60 + Number(tm[2]);
        if (mins < 9 * 60 + 30) return 0;
        if (mins < 12 * 60 + 30) return 1;
        if (mins < 14 * 60 + 30) return 2;
        if (mins < 17 * 60 + 30) return 3;
        return 4;
    }
    return 0;
}

function findBestActiveCourseIdx(courses) {
    if (!courses || !courses.length) return 0;
    const nowIdx = courses.findIndex(c => c.status === 'now');
    if (nowIdx >= 0) return nowIdx;
    const upcomingIdx = courses.findIndex(c => c.status !== 'clear' && !c.hasEnded);
    if (upcomingIdx >= 0) return upcomingIdx;
    const unclaimedIdx = courses.findIndex(c => c.status !== 'clear');
    if (unclaimedIdx >= 0) return unclaimedIdx;
    return 0;
}

export default function HomeTimetableHubPage() {
    const router = useRouter();
    const [mounted, setMounted] = useState(false);
    const [nativeApp, setNativeApp] = useState(false);
    const [profile, setProfile] = useState({ nickname: '', avatarDataUrl: '' });
    const [report, setReport] = useState(null);
    const [prefs, setPrefs] = useState({
        attendanceMap: {},
        multiplierMap: {},
        activeTerm: '',
        equippedPlateId: '',
        equippedTitleId: '',
        showPlate: true,
        selectedPlateUrl: '',
        selectedIconUrl: '',
    });
    const [ttState, setTtState] = useState({
        selectedWeek: -1,
        termStartDate: '',
        customCourses: [],
        deletedIds: [],
        manualClearedIds: [],
        activeTimetableTitle: '',
        activeTimetablePlate: '',
    });
    const [storySeed, setStorySeed] = useState(0);
    const [clockTick, setClockTick] = useState(0);
    const [activeDayIdx, setActiveDayIdx] = useState(0);
    const [selectedNodeByDay, setSelectedNodeByDay] = useState({});
    const [viewMode, setViewMode] = useState('track'); // 'track' (跑图) | 'week' (周表)
    const pendingFocusTodayRef = useRef(true);
    const pendingFocusCourseRef = useRef(null);
    const pendingFocusExamRef = useRef(false);

    // 弹窗状态
    const [weekModalOpen, setWeekModalOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [bagOpen, setBagOpen] = useState(false);
    const [rewardModal, setRewardModal] = useState(null);
    const [dressOpen, setDressOpen] = useState(false);
    const [challengeOpen, setChallengeOpen] = useState(false);
    const [accountOpen, setAccountOpen] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [refreshMsg, setRefreshMsg] = useState('');

    // 自由添加课程表单状态
    const [formDay, setFormDay] = useState('mon');
    const [formSlot, setFormSlot] = useState('1-2|08:00-09:25');
    const [formName, setFormName] = useState('');
    const [formRoom, setFormRoom] = useState('');
    const [formIcon, setFormIcon] = useState('math');
    const [formTier, setFormTier] = useState('REMASTER|14.5|#9333ea');
    const [formChallenge, setFormChallenge] = useState('none');
    const [formError, setFormError] = useState('');

    // 纯 GPU translate3d 轮播与 7 日胶囊滑块 refs（零 scroll-snap 冲突、零过冲）
    const dayBtnRefs = useRef([]);
    const [pillStyle, setPillStyle] = useState({ width: 0, left: 0, ready: false });
    const [dragX, setDragX] = useState(0);
    const [isDragging, setIsDragging] = useState(false);
    const dragRef = useRef({ active: false, startX: 0, startY: 0, locked: null, dx: 0 });

    useEffect(() => {
        const stored = getStoredReport();
        if (!stored?.semesters?.length) {
            router.replace('/login');
            return;
        }
        setProfile(getProfile());
        setReport(stored);
        setPrefs(getB50Prefs());
        setTtState(getTimetableState());
        setActiveDayIdx(getLiveTimeInfo().dayIdx);
        setNativeApp(isNativeMobile());
        setMounted(true);
        const timer = setInterval(() => setClockTick(t => t + 1), 30000);
        return () => clearInterval(timer);
    }, [router]);

    useEffect(() => {
        const onBack = (e) => {
            if (rewardModal) { setRewardModal(null); e.preventDefault(); return; }
            if (weekModalOpen) { setWeekModalOpen(false); e.preventDefault(); return; }
            if (addOpen) { setAddOpen(false); e.preventDefault(); return; }
            if (bagOpen) { setBagOpen(false); e.preventDefault(); return; }
            if (dressOpen) { setDressOpen(false); e.preventDefault(); return; }
            if (challengeOpen) { setChallengeOpen(false); e.preventDefault(); return; }
            if (accountOpen) { setAccountOpen(false); e.preventDefault(); return; }
        };
        window.addEventListener('capacitor-back', onBack);
        return () => window.removeEventListener('capacitor-back', onBack);
    }, [rewardModal, weekModalOpen, addOpen, bagOpen, dressOpen, challengeOpen, accountOpen]);

    const b50 = useMemo(() => {
        if (!report?.semesters?.length) return null;
        return buildB50Data(report, {
            apGpaThreshold: 4.5,
            attendanceMap: prefs.attendanceMap,
            multiplierMap: prefs.multiplierMap,
            currentTermTitle: prefs.activeTerm || null,
        });
    }, [report, prefs]);

    const equippedPlate = useMemo(() => {
        if (!b50) return null;
        return b50.unlockedPlates?.find(x => x.id === prefs.equippedPlateId) || b50.defaultPlate || null;
    }, [b50, prefs.equippedPlateId]);

    const equippedTitle = useMemo(() => {
        if (!b50) return null;
        return b50.unlockedTitles?.find(x => x.id === prefs.equippedTitleId) || b50.defaultTitle || null;
    }, [b50, prefs.equippedTitleId]);

    const {
        areas,
        isRealTimetable,
        currentWeek,
        effectiveWeek,
        weekRelation,
        isBossWeek,
        examTotalCount,
        examSummary,
        weeklyStats,
        maxWeeks: termMaxWeeks,
        weekRangeText,
        weekPhaseLabel,
    } = useMemo(() => {
        void clockTick;
        return buildWeeklyAreas(report, ttState, storySeed);
    }, [report, ttState, storySeed, clockTick]);

    const weekSummaryList = useMemo(
        () => getWeekSummaryList(report, ttState),
        [report, ttState]
    );

    const maxWeeks = termMaxWeeks || weekSummaryList.length || 20;

    const selectWeek = (weekNum) => {
        const clamped = weekNum === 0 ? 0 : Math.max(1, Math.min(maxWeeks, weekNum));
        setTtState(saveTimetableState({ selectedWeek: clamped }));
    };

    const jumpToExamWeek = (weekNum) => {
        if (!weekNum) return;
        pendingFocusExamRef.current = true;
        setViewMode('track');
        selectWeek(weekNum);
    };

    const firstExamWeek = useMemo(
        () => weekSummaryList.find(w => w.examCount > 0)?.week || null,
        [weekSummaryList]
    );

    const stepWeek = (delta) => {
        const base = effectiveWeek === 0 ? currentWeek : effectiveWeek;
        selectWeek(Math.max(1, Math.min(maxWeeks, base + delta)));
    };

    const calibrateCurrentWeek = (weekNum) => {
        const nextStart = calcTermStartForWeek(weekNum, maxWeeks);
        setTtState(saveTimetableState({ termStartDate: nextStart, selectedWeek: weekNum }));
        setWeekModalOpen(false);
    };

    const jacketMap = useMemo(() => {
        const map = {};
        if (!mounted || typeof document === 'undefined') return map;
        for (const d of areas) {
            for (const c of d.courses) {
                if (!map[c.id]) {
                    map[c.id] = renderCourseJacketDataUrl(c.courseForJacket, 140);
                }
            }
        }
        return map;
    }, [areas, mounted]);

    const rewardStats = useMemo(() => {
        let unlocked = 0;
        let total = 0;
        const items = [];
        for (const d of areas) {
            for (const c of d.courses) {
                total++;
                const ok = c.status === 'clear';
                if (ok) unlocked++;
                items.push({ id: c.id, day: d.day, source: c.name, ok, ...c.reward });
            }
            if (d.areaReward) {
                total++;
                const ok = d.courses.length > 0 && d.courses.every(c => c.status === 'clear');
                if (ok) unlocked++;
                items.push({ id: `area_${d.id}`, day: d.day, source: `${d.day}区域 GOAL 全通关`, ok, ...d.areaReward });
            }
        }
        return { unlocked, total, items };
    }, [areas]);

    const updatePillPosition = useCallback((idx) => {
        const btn = dayBtnRefs.current[idx];
        if (!btn) return;
        setPillStyle({ width: btn.offsetWidth, left: btn.offsetLeft, ready: true });
    }, []);

    useEffect(() => {
        if (!mounted) return;
        const raf = requestAnimationFrame(() => updatePillPosition(activeDayIdx));
        const onResize = () => updatePillPosition(activeDayIdx);
        window.addEventListener('resize', onResize);
        return () => {
            cancelAnimationFrame(raf);
            window.removeEventListener('resize', onResize);
        };
    }, [mounted, activeDayIdx, updatePillPosition, areas]);

    const scrollToDay = useCallback((idx) => {
        const len = areas.length || 7;
        const nextIdx = ((idx % len) + len) % len;
        setActiveDayIdx(nextIdx);
        updatePillPosition(nextIdx);
    }, [areas.length, updatePillPosition]);

    const todayIdx = useMemo(() => {
        void clockTick;
        return getLiveTimeInfo().dayIdx;
    }, [clockTick]);

    const jumpToTodayAndActiveClass = useCallback(() => {
        const target = findActiveOrNextTarget(areas);
        const liveDayIdx = target.dayIdx;
        pendingFocusTodayRef.current = true;
        setViewMode('track');
        if (effectiveWeek !== currentWeek) {
            setTtState(saveTimetableState({ selectedWeek: currentWeek }));
        }
        scrollToDay(liveDayIdx);
        if (effectiveWeek === currentWeek && areas[liveDayIdx]) {
            const day = areas[liveDayIdx];
            setSelectedNodeByDay(prev => ({ ...prev, [day.id]: target.courseIdx }));
            pendingFocusTodayRef.current = false;
        }
    }, [effectiveWeek, currentWeek, areas, scrollToDay]);

    useEffect(() => {
        if (!mounted || !areas.length) return;
        if (pendingFocusTodayRef.current && effectiveWeek === currentWeek) {
            const target = findActiveOrNextTarget(areas);
            const day = areas[target.dayIdx];
            if (day) {
                setActiveDayIdx(target.dayIdx);
                setSelectedNodeByDay(prev => ({ ...prev, [day.id]: target.courseIdx }));
            }
            pendingFocusTodayRef.current = false;
        }
        if (pendingFocusExamRef.current) {
            let targetDayIdx = examSummary?.nextExam?.dayIdx;
            if (targetDayIdx == null || !areas[targetDayIdx]?.courses?.length) {
                targetDayIdx = areas.findIndex(d => d.courses.some(c => c.isBoss || c.isExam));
            }
            if (targetDayIdx < 0) {
                targetDayIdx = areas.findIndex(d => d.courses.length > 0);
            }
            if (targetDayIdx >= 0 && areas[targetDayIdx]) {
                const day = areas[targetDayIdx];
                const examIdx = day.courses.findIndex(c => c.isBoss || c.isExam);
                const courseIdx = examIdx >= 0 ? examIdx : 0;
                setActiveDayIdx(targetDayIdx);
                setSelectedNodeByDay(prev => ({ ...prev, [day.id]: courseIdx }));
            }
            pendingFocusExamRef.current = false;
        }
        if (pendingFocusCourseRef.current) {
            const { dayId, courseId } = pendingFocusCourseRef.current;
            const dIdx = areas.findIndex(a => a.id === dayId);
            if (dIdx >= 0) {
                const cIdx = areas[dIdx].courses.findIndex(c => c.id === courseId);
                if (cIdx >= 0) {
                    setActiveDayIdx(dIdx);
                    setSelectedNodeByDay(prev => ({ ...prev, [dayId]: cIdx }));
                    pendingFocusCourseRef.current = null;
                }
            }
        }
    }, [mounted, areas, effectiveWeek, currentWeek, examSummary]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') {
                if (rewardModal) { setRewardModal(null); e.preventDefault(); return; }
                if (weekModalOpen) { setWeekModalOpen(false); e.preventDefault(); return; }
                if (addOpen) { setAddOpen(false); e.preventDefault(); return; }
                if (bagOpen) { setBagOpen(false); e.preventDefault(); return; }
                if (dressOpen) { setDressOpen(false); e.preventDefault(); return; }
                if (challengeOpen) { setChallengeOpen(false); e.preventDefault(); return; }
                if (accountOpen) { setAccountOpen(false); e.preventDefault(); return; }
                return;
            }
            if (addOpen || bagOpen || rewardModal || dressOpen || challengeOpen || accountOpen || weekModalOpen) return;
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
            if (viewMode === 'week') {
                if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    stepWeek(-1);
                } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    stepWeek(1);
                }
                return;
            }
            if (e.key === 'ArrowLeft') {
                e.preventDefault();
                scrollToDay(activeDayIdx - 1);
            } else if (e.key === 'ArrowRight') {
                e.preventDefault();
                scrollToDay(activeDayIdx + 1);
            } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
                const curDay = areas[activeDayIdx];
                if (!curDay || !curDay.courses.length) return;
                e.preventDefault();
                const n = curDay.courses.length;
                const defIdx = findBestActiveCourseIdx(curDay.courses);
                const curIdx = Math.min(selectedNodeByDay[curDay.id] ?? defIdx, n - 1);
                const nextIdx = e.key === 'ArrowDown' ? (curIdx + 1) % n : (curIdx - 1 + n) % n;
                setSelectedNodeByDay(prev => ({ ...prev, [curDay.id]: nextIdx }));
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [activeDayIdx, areas, selectedNodeByDay, scrollToDay, viewMode, effectiveWeek, currentWeek, maxWeeks, addOpen, bagOpen, rewardModal, dressOpen, challengeOpen, accountOpen, weekModalOpen]);

    // 统一触控 & 鼠标拖拽（1:1 跟手，松手单调减速落位，绝无回弹过冲）
    const finishDrag = useCallback(() => {
        if (!dragRef.current.active) return;
        const dx = dragRef.current.dx;
        dragRef.current = { active: false, startX: 0, startY: 0, locked: null, dx: 0 };
        setIsDragging(false);
        setDragX(0);
        if (Math.abs(dx) >= 48) {
            scrollToDay(dx < 0 ? activeDayIdx + 1 : activeDayIdx - 1);
        }
    }, [activeDayIdx, scrollToDay]);

    const handleMouseDown = (e) => {
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) return;
        if (e.target.closest('button')) return;
        dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, locked: 'x', dx: 0 };
        setIsDragging(true);
    };

    const handleTouchStart = (e) => {
        if (e.touches.length !== 1) return;
        const t = e.touches[0];
        dragRef.current = { active: true, startX: t.clientX, startY: t.clientY, locked: null, dx: 0 };
    };

    const handleTouchMove = (e) => {
        if (!dragRef.current.active || e.touches.length !== 1) return;
        const t = e.touches[0];
        const dx = t.clientX - dragRef.current.startX;
        const dy = t.clientY - dragRef.current.startY;
        if (!dragRef.current.locked) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            dragRef.current.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
            if (dragRef.current.locked === 'x') setIsDragging(true);
        }
        if (dragRef.current.locked === 'x') {
            dragRef.current.dx = dx;
            setDragX(dx);
        }
    };

    const handleTouchEnd = () => finishDrag();

    useEffect(() => {
        const onMove = (e) => {
            if (!dragRef.current.active || dragRef.current.locked !== 'x') return;
            const dx = e.clientX - dragRef.current.startX;
            dragRef.current.dx = dx;
            setDragX(dx);
        };
        const onUp = () => finishDrag();
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        return () => {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
        };
    }, [finishDrag]);

    const handleSaveProfile = (patch) => setProfile(saveProfile(patch));
    const handleSavePrefs = (patch) => setPrefs(saveB50Prefs(patch));

    const handleCyclePlateBg = () => {
        const list = ASSET_MANIFEST?.plates || [];
        if (!list.length) return;
        const curIdx = list.indexOf(prefs.selectedPlateUrl);
        const nextUrl = list[(curIdx + 1) % list.length];
        handleSavePrefs({ selectedPlateUrl: nextUrl });
    };

    const handleRefreshAll = async () => {
        if (refreshing) return;
        setRefreshing(true);
        setRefreshMsg('');
        try {
            let nextData = null;
            const creds = getSessionCreds();
            if (isNativeMobile()) {
                try {
                    nextData = await nativeRefreshGradesWithSession(report?.studentId || creds?.username || '');
                } catch {
                    if (creds) nextData = await nativeIdsLoginAndFetch(creds.username, creds.password);
                }
            } else if (creds) {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: creds.username, password: creds.password, method: 'ids' }),
                });
                const json = await res.json();
                if (res.ok && json.code === 200) nextData = json.data;
            }
            if (!nextData) {
                router.push('/login');
                return;
            }
            saveStoredReport(nextData);
            setReport(nextData);
            if (nextData?.attendance?.byCourseKey && Object.keys(nextData.attendance.byCourseKey).length > 0) {
                handleSavePrefs({ attendanceMap: { ...(prefs.attendanceMap || {}), ...nextData.attendance.byCourseKey } });
            }
            setRefreshMsg('成绩与课表已同步 ✓');
            setTimeout(() => setRefreshMsg(''), 2500);
        } catch (err) {
            setRefreshMsg(err?.message || '同步失败，请重新登录');
            setTimeout(() => setRefreshMsg(''), 3000);
        } finally {
            setRefreshing(false);
        }
    };

    const handleLogout = () => {
        clearStoredReport();
        clearB50Prefs();
        clearTimetableState();
        clearSessionCreds();
        clearNativeCookies();
        saveProfile({ avatarDataUrl: '', nickname: '' });
        router.replace('/login');
    };

    const openAddModalForDay = (dayId) => {
        setFormDay(dayId || areas[activeDayIdx]?.id || 'mon');
        setFormName('');
        setFormRoom('');
        setFormError('');
        setAddOpen(true);
    };

    const handleAddSubmit = (e) => {
        e.preventDefault();
        const name = formName.trim();
        if (!name) {
            setFormError('请输入课程名称');
            return;
        }
        if (name.length > 30) {
            setFormError('课程名称请控制在 30 字以内');
            return;
        }
        setFormError('');
        const [slot, time] = formSlot.split('|');
        const [tier, level, color] = formTier.split('|');
        const challengeText = formChallenge === 'boss'
            ? '🔥 期末魔王曲：自定义考试（LIFE 生存挑战）'
            : formChallenge === 'quiz'
                ? '🧪 课题曲：自定义随堂测验待通关'
                : formChallenge === 'hw'
                    ? '📝 课题曲：自定义待交作业（DDL 进行中）'
                    : '☕ 无作业无测验 · 顺风巡航';
        const newId = `custom_${Date.now()}`;
        const newCourse = {
            id: newId,
            dayId: formDay,
            slot,
            time,
            name,
            room: formRoom.trim() || '一教 101',
            tier,
            level,
            color,
            iconKey: formIcon,
            challengeType: formChallenge,
            challengeText,
            reward: pickRewardForCourse(name, newId, effectiveWeek, null, formIcon),
        };
        pendingFocusCourseRef.current = { dayId: formDay, courseId: newId };
        setTtState(saveTimetableState({
            customCourses: [...(ttState.customCourses || []), newCourse],
        }));
        setAddOpen(false);
        setViewMode('track');
        const targetIdx = areas.findIndex(a => a.id === formDay);
        if (targetIdx >= 0 && targetIdx !== activeDayIdx) {
            setTimeout(() => scrollToDay(targetIdx), 40);
        }
    };

    const handleDeleteCourse = (dayId, courseId, isCustom) => {
        const patch = isCustom
            ? { customCourses: (ttState.customCourses || []).filter(c => c.id !== courseId) }
            : { deletedIds: Array.from(new Set([...(ttState.deletedIds || []), courseId])) };
        setTtState(saveTimetableState(patch));
        setSelectedNodeByDay(prev => ({ ...prev, [dayId]: 0 }));
    };

    const getRemainingLife = (course) => {
        if (!course?.isBoss) return 0;
        return course.bossInitialLife ?? course.bossMaxLife;
    };

    const handleCompleteCourse = (day, course) => {
        if (!course || course.status === 'clear') return;
        if (!course.hasEnded) return;
        if (course.isBoss && getRemainingLife(course) <= 0) return;
        const scopedKey = `${effectiveWeek}:${course.id}`;
        const nextManual = Array.from(new Set([...(ttState.manualClearedIds || []), scopedKey]));
        const areaCleared = day.courses.every(x => x.id === course.id || x.status === 'clear');
        const nextPatch = {
            manualClearedIds: nextManual,
            activeTimetableTitle: course.reward?.name || ttState.activeTimetableTitle,
        };
        if (areaCleared && day.areaReward?.name) {
            nextPatch.activeTimetablePlate = day.areaReward.name.split('·')[0].trim();
        }
        setTtState(saveTimetableState(nextPatch));
        setRewardModal({
            course,
            jacketUrl: jacketMap[course.id] || '',
            areaCleared,
            areaReward: day.areaReward,
            survivedLife: course.isBoss ? getRemainingLife(course) : null,
            maxLife: course.isBoss ? course.bossMaxLife : null,
        });
    };

    if (!mounted) {
        return <div className="min-h-screen w-full b40-sky-bg" />;
    }

    const displayName = (profile.nickname && !/^\d{8,}$/.test(profile.nickname.trim()))
        ? profile.nickname.trim()
        : 'USSTer';
    const plateBgUrl = prefs.selectedPlateUrl || (ASSET_MANIFEST?.plates?.[0] || '');
    const avatarUrl = profile.avatarDataUrl || prefs.selectedIconUrl || (ASSET_MANIFEST?.icons?.[0] || '');
    const activePlateLabel = ttState.activeTimetablePlate || equippedPlate?.label || '';
    const activeTitleLabel = ttState.activeTimetableTitle || equippedTitle?.label || '早八灵魂出窍态';
    const weekTotalCourses = areas.reduce((s, d) => s + d.courses.length, 0);
    const weekClearedCourses = areas.reduce((s, d) => s + d.courses.filter(c => c.status === 'clear').length, 0);
    const weekPendingChallenges = areas.reduce(
        (s, d) => s + d.courses.filter(c => isChallenge(c) && c.status !== 'clear').length,
        0
    );
    const weekChallengeList = [];
    for (let di = 0; di < areas.length; di++) {
        const d = areas[di];
        for (let ci = 0; ci < d.courses.length; ci++) {
            const c = d.courses[ci];
            if (isChallenge(c)) {
                weekChallengeList.push({ dayIdx: di, courseIdx: ci, dayId: d.id, day: d.day, course: c });
            }
        }
    }

    return (
        <div className="relative h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible w-full text-slate-800 flex justify-center">
            {/* 固定静态底板：彻底杜绝安卓上下拖动时背景跟着晃动重绘 */}
            <div className="fixed inset-0 -z-10 pointer-events-none b40-sky-bg" />
            <div
                className={`w-full h-full lg:h-auto lg:min-h-screen flex flex-col relative ${
                    nativeApp
                        ? 'max-w-[440px] pb-[env(safe-area-inset-bottom)]'
                        : 'max-w-[460px] lg:max-w-[1160px] lg:px-5 lg:pb-6'
                }`}
            >
                {/* 1. 现代平面纯色顶栏（移动端固定锁死在滚动区之外，上下拖动绝不位移） */}
                <header
                    className={`bg-[#1e293b] text-white border-b-2 border-[#10b981] shrink-0 z-30 pt-[env(safe-area-inset-top)] ${
                        nativeApp ? '' : 'lg:sticky lg:top-0 lg:mt-3 lg:rounded-lg lg:border-b-0 lg:shadow-sm lg:pt-0'
                    }`}
                >
                    <div className="h-11 lg:h-13 px-2.5 lg:px-5 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-white shadow-sm inline-flex items-center gap-[0.5px] text-[11px] lg:text-xs font-black tracking-wider leading-none">
                            <span className="text-[#ef4444]">U</span>
                            <span className="text-[#f59e0b]">S</span>
                            <span className="text-[#16a34a]">S</span>
                            <span className="text-[#0284c7]">T</span>
                        </span>
                        <span className="text-xs lg:text-base font-black tracking-wide">上理DX</span>
                        <button
                            type="button"
                            onClick={() => setWeekModalOpen(true)}
                            className="px-2 py-0.5 rounded bg-white/15 hover:bg-white/25 text-white text-[10.5px] lg:text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                        >
                            <span>{effectiveWeek === 0 ? '全周' : `第${effectiveWeek}周`}</span>
                            {effectiveWeek === currentWeek && (
                                <span className="px-1 rounded-sm bg-[#10b981] text-white text-[8.5px] leading-tight">本周</span>
                            )}
                            <span className="text-[9px] opacity-80">▾</span>
                        </button>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <div
                            className="inline-flex items-center rounded bg-white/10 p-0.5 border border-white/15"
                            role="tablist"
                            aria-label="课表视图切换"
                        >
                            <button
                                type="button"
                                role="tab"
                                aria-selected={viewMode === 'track'}
                                onClick={() => setViewMode('track')}
                                className={`arcade-press px-2 py-0.5 rounded-sm text-[10px] lg:text-[11px] font-black transition cursor-pointer ${
                                    viewMode === 'track'
                                        ? 'bg-[#10b981] text-white shadow-sm'
                                        : 'text-slate-300 hover:text-white'
                                }`}
                            >
                                跑图
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={viewMode === 'week'}
                                onClick={() => setViewMode('week')}
                                className={`arcade-press px-2 py-0.5 rounded-sm text-[10px] lg:text-[11px] font-black transition cursor-pointer ${
                                    viewMode === 'week'
                                        ? 'bg-[#4f46e5] text-white shadow-sm'
                                        : 'text-slate-300 hover:text-white'
                                }`}
                            >
                                周表
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => openAddModalForDay(areas[activeDayIdx]?.id)}
                            title="添加自定义课程"
                            className="h-6.5 lg:h-7 px-2 lg:px-2.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition"
                        >
                            <span>＋</span>
                            {!nativeApp && <span className="hidden lg:inline">添课</span>}
                        </button>
                        <button
                            type="button"
                            onClick={() => setBagOpen(true)}
                            title="本周奖励仓库"
                            className="h-6.5 lg:h-7 px-2 lg:px-2.5 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-slate-100 text-[10.5px] lg:text-[11px] font-black flex items-center gap-1 cursor-pointer transition"
                        >
                            <span>🎁</span>
                            <span className="font-mono">{rewardStats.unlocked}/{rewardStats.total}</span>
                        </button>
                    </div>
                    </div>
                </header>

                {/* 主体双端布局（移动端内嵌独立滚动容器 + overscroll-y-none 杜绝整页抖动；桌面端双栏 0px 平齐） */}
                <div className={`flex-1 min-h-0 overflow-y-auto overscroll-y-none lg:overflow-visible flex flex-col ${nativeApp ? '' : 'lg:flex-none lg:grid lg:grid-cols-[356px_minmax(0,1fr)] lg:gap-4 lg:items-stretch lg:pt-4'}`}>
                    {/* 左栏 / 移动端顶部：手机端极度紧凑单屏直达，桌面端与右栏顶底平齐 */}
                    <aside className={`shrink-0 ${nativeApp ? '' : 'lg:flex lg:flex-col lg:space-y-3 lg:min-h-0'}`}>
                        {/* 2. 玩家名牌条 */}
                        <div className={`px-2.5 pt-1.5 pb-1 ${nativeApp ? '' : 'lg:p-0'}`}>
                            <div className="relative rounded-lg overflow-hidden flat-card bg-white text-slate-900 p-1.5 lg:p-2.5 flex items-center gap-2 lg:gap-2.5">
                                {plateBgUrl && (
                                    <img
                                        src={plateBgUrl}
                                        alt="姓名框底图"
                                        className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                                    />
                                )}
                                <div
                                    className="absolute inset-y-0 left-0 w-[78%] pointer-events-none"
                                    style={{ background: 'linear-gradient(90deg, #ffffff 0%, rgba(255,255,255,0.92) 72%, rgba(255,255,255,0) 100%)' }}
                                />

                                <button
                                    type="button"
                                    onClick={() => setDressOpen(true)}
                                    title="点击更换头像/姓名框/昵称"
                                    className="relative z-10 w-10 h-10 lg:w-12 lg:h-12 shrink-0 rounded-md border border-slate-200 bg-[#4f46e5] overflow-hidden flex items-center justify-center text-white font-black text-lg lg:text-xl cursor-pointer"
                                >
                                    {avatarUrl ? (
                                        <img src={avatarUrl} alt="头像" className="w-full h-full object-cover" />
                                    ) : (
                                        '☺'
                                    )}
                                </button>

                                <div className="relative z-10 flex-1 min-w-0 space-y-0.5 lg:space-y-1">
                                    <div className="flex items-center gap-1">
                                        <span className="px-1.5 py-0.5 rounded-sm bg-[#4f46e5] text-white font-mono font-black text-[9.5px] lg:text-[10px]">
                                            DX {b50?.totalRating ?? 0}
                                        </span>
                                        <span
                                            className="px-1.5 py-0.5 rounded-sm text-white font-black text-[9.5px] lg:text-[10px]"
                                            style={{ background: b50?.dan?.color || '#f59e0b' }}
                                        >
                                            {b50?.dan?.label || '初学者'}
                                        </span>
                                        {activePlateLabel && (
                                            <span className="px-1.5 py-0.5 rounded-sm bg-[#f43f5e] text-white font-black text-[9.5px] lg:text-[10px] truncate max-w-[84px] lg:max-w-[96px]">
                                                {activePlateLabel}
                                            </span>
                                        )}
                                        <button
                                            type="button"
                                            onClick={handleCyclePlateBg}
                                            title="快速切换姓名框底图"
                                            className="ml-auto px-1.5 py-0.5 rounded-sm bg-slate-100 hover:bg-slate-200 text-slate-700 font-black text-[10px] cursor-pointer"
                                        >
                                            🎨
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="text-xs lg:text-sm font-black text-slate-900 leading-tight truncate">{displayName}</span>
                                        <span className="px-1.5 py-0.5 rounded-sm bg-slate-800 text-[#fde047] text-[9.5px] font-bold truncate max-w-[140px] lg:hidden">
                                            ✦ {activeTitleLabel}
                                        </span>
                                    </div>
                                    <div className="hidden lg:block px-2 py-0.5 rounded-sm bg-slate-800 text-[#fde047] text-[10px] font-bold truncate">
                                        ✦ {activeTitleLabel}
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 3. B40 主打入口 + 快捷功能（手机端合并为单行超紧凑横条，桌面端展开大海报+3格条） */}
                        <div className={`px-2.5 pb-1.5 ${nativeApp ? '' : 'lg:p-0 lg:space-y-2.5'}`}>
                            {/* 移动端紧凑一行：电光蓝 B40 主按钮 + 装扮/牌子/同步 */}
                            <div className={`${nativeApp ? 'flex' : 'flex lg:hidden'} items-stretch gap-1.5`}>
                                <Link
                                    href="/b50"
                                    className="flex-1 min-w-0 rounded-lg bg-[#4f46e5] text-white px-2.5 py-1.5 flex items-center justify-between gap-1.5 shadow-sm active:opacity-90"
                                >
                                    <div className="min-w-0 flex items-center gap-1.5">
                                        <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-white text-[#4f46e5] text-[9.5px] font-black">
                                            B40
                                        </span>
                                        <span className="text-xs font-black truncate">成绩海报</span>
                                    </div>
                                    <span className="shrink-0 text-xs font-black text-indigo-100">进入 ›</span>
                                </Link>
                                <button
                                    type="button"
                                    onClick={() => setDressOpen(true)}
                                    className="shrink-0 px-2.5 py-1.5 rounded-lg flat-card bg-white text-slate-800 text-[11px] font-black cursor-pointer"
                                    title="装扮与昵称"
                                >
                                    🎨 装扮
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setChallengeOpen(true)}
                                    className="shrink-0 px-2.5 py-1.5 rounded-lg flat-card bg-white text-slate-800 text-[11px] font-black cursor-pointer"
                                    title="牌子与段位"
                                >
                                    🏅 {b50?.unlockedPlates?.length || 0}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setAccountOpen(true)}
                                    className="shrink-0 px-2.5 py-1.5 rounded-lg flat-card bg-white text-slate-800 text-[11px] font-black cursor-pointer"
                                    title="同步与账号"
                                >
                                    ⚙
                                </button>
                            </div>

                            {/* Web 桌面端舒展大海报 + 3 格功能条 */}
                            {!nativeApp && (
                                <div className="hidden lg:block space-y-2.5">
                                    <Link
                                        href="/b50"
                                        className="group relative flex items-stretch w-full rounded-lg bg-[#4f46e5] hover:bg-[#4338ca] text-white overflow-hidden shadow-sm transition"
                                    >
                                        <div className="flex-1 min-w-0 px-3.5 py-3">
                                            <div className="flex items-center gap-1.5">
                                                <span className="text-[10px] font-black tracking-wider px-1.5 py-0.5 rounded-sm bg-white text-[#4f46e5]">
                                                    BEST 40
                                                </span>
                                                <span className="text-[10.5px] font-mono font-bold text-indigo-100 truncate">
                                                    B30 {b50?.b35Rating ?? 0} + B10 {b50?.b15Rating ?? 0}
                                                </span>
                                            </div>
                                            <div className="text-[15px] font-black tracking-wide leading-tight mt-1">
                                                生成 / 查看 B40 成绩海报
                                            </div>
                                        </div>
                                        <div className="shrink-0 w-20 pl-3 bg-slate-900 text-white flex flex-col items-center justify-center font-black text-xs group-hover:bg-[#312e81] transition cut-flap-right">
                                            <span className="text-base leading-none text-[#38bdf8]">›</span>
                                            <span className="text-[10px] tracking-widest mt-0.5">进入</span>
                                        </div>
                                    </Link>

                                    <div className="grid grid-cols-3 rounded-lg overflow-hidden flat-card bg-white divide-x divide-slate-200">
                                        <button
                                            type="button"
                                            onClick={() => setDressOpen(true)}
                                            className="py-2 px-1.5 hover:bg-slate-50 text-slate-800 text-[11px] font-black transition cursor-pointer"
                                        >
                                            🎨 装扮/昵称
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setChallengeOpen(true)}
                                            className="py-2 px-1.5 hover:bg-slate-50 text-slate-800 text-[11px] font-black transition cursor-pointer"
                                        >
                                            🏅 牌子({b50?.unlockedPlates?.length || 0})
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setAccountOpen(true)}
                                            className="py-2 px-1.5 hover:bg-slate-50 text-slate-800 text-[11px] font-black transition cursor-pointer"
                                        >
                                            ⚙ 同步/账号
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {!isRealTimetable && (
                            <div className={`px-3 pb-1.5 ${nativeApp ? '' : 'lg:p-0'}`}>
                                <button
                                    type="button"
                                    onClick={() => setAccountOpen(true)}
                                    className="w-full rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-black text-amber-800 text-center hover:bg-amber-100 transition cursor-pointer"
                                >
                                    尚未同步本学期课表 · 点此刷新
                                </button>
                            </div>
                        )}

                        {/* Web 桌面端专属：纯色几何周概览 */}
                        {!nativeApp && (
                            <div className="hidden lg:block rounded-lg overflow-hidden flat-card bg-white">
                                <div className="px-3 py-1.5 bg-slate-800 text-white flex items-center justify-between">
                                    <span className="text-[11px] font-black tracking-wider">
                                        {effectiveWeek === 0 ? 'ALL WEEKS' : `第 ${effectiveWeek} 周`} · 跑图概览
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                        {weekRangeText && (
                                            <span className="text-[10px] font-mono text-slate-300">{weekRangeText}</span>
                                        )}
                                        <span className="px-1.5 py-0.5 rounded-sm bg-white/15 text-slate-100 text-[9.5px] font-black">
                                            {weekPhaseLabel}
                                        </span>
                                    </div>
                                </div>
                                {/* 平行四边形斜切遥测数据条（区别于普通表格格子） */}
                                <div className="relative overflow-hidden bg-[#eef2ff] grid grid-cols-3 text-center">
                                    <div className="py-2.5 bg-[#eef2ff]">
                                        <div className="text-[9.5px] font-bold text-indigo-700">总里程</div>
                                        <div className="text-base font-black italic font-mono text-slate-900">{(weekTotalCourses * 2).toFixed(1)}<span className="text-[10px] not-italic ml-0.5">km</span></div>
                                    </div>
                                    <div className="relative py-2.5 bg-[#ecfdf5] -skew-x-12 mx-[-4px] border-x-2 border-white">
                                        <div className="skew-x-12">
                                            <div className="text-[9.5px] font-bold text-emerald-700">完走进度</div>
                                            <div className="text-base font-black italic font-mono text-slate-900">{weekClearedCourses}/{weekTotalCourses}</div>
                                        </div>
                                    </div>
                                    <div className="py-2.5 bg-[#fff1f2]">
                                        <div className="text-[9.5px] font-bold text-rose-700">待通课题曲</div>
                                        <div className="text-base font-black italic font-mono text-slate-900">{weekPendingChallenges}<span className="text-[10px] not-italic ml-0.5">曲</span></div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Web 桌面端专属：本周课题曲清单（自动伸展与右栏底部平齐，高亮当前选中项） */}
                        {!nativeApp && (
                            <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:min-h-0 rounded-lg overflow-hidden flat-card bg-white">
                                <div className="shrink-0 px-3 py-1.5 bg-slate-800 text-white flex items-center justify-between">
                                    <span className="text-[11px] font-black tracking-wider">本周课题曲清单</span>
                                    <span className="px-1.5 py-0.5 rounded-sm bg-[#f43f5e] text-white text-[9.5px] font-black">
                                        {weekChallengeList.length > 0 ? `${weekChallengeList.length} 曲` : 'CLEAR'}
                                    </span>
                                </div>
                                {weekChallengeList.length === 0 ? (
                                    <div className="flex-1 flex flex-col items-center justify-center gap-2 p-5 text-center bg-slate-50/70">
                                        <div className="px-3 py-1 rounded-sm bg-[#10b981] text-white font-mono text-[11px] font-black tracking-widest">
                                            ALL CLEAR
                                        </div>
                                        <div className="text-xs font-black text-slate-700">
                                            本周暂无待交作业或测验
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative flex-1 min-h-[140px]">
                                        <div className="absolute inset-0 divide-y divide-slate-100 overflow-y-auto">
                                        {weekChallengeList.map((item) => {
                                            const done = item.course.status === 'clear';
                                            const curDay = areas[activeDayIdx];
                                            const curDefIdx = curDay ? findBestActiveCourseIdx(curDay.courses) : 0;
                                            const curSelIdx = curDay ? Math.min(selectedNodeByDay[curDay.id] ?? curDefIdx, Math.max(0, curDay.courses.length - 1)) : 0;
                                            const isCurrentActive = item.dayIdx === activeDayIdx && item.courseIdx === curSelIdx;
                                            return (
                                                <button
                                                    key={`${item.dayId}_${item.course.id}`}
                                                    type="button"
                                                    onClick={() => {
                                                        setSelectedNodeByDay(prev => ({ ...prev, [item.dayId]: item.courseIdx }));
                                                        setViewMode('track');
                                                        scrollToDay(item.dayIdx);
                                                    }}
                                                    className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition cursor-pointer border-l-[3px] ${
                                                        isCurrentActive
                                                            ? 'border-l-[#4f46e5] bg-indigo-50/80'
                                                            : done
                                                                ? 'border-l-transparent bg-emerald-50/50 opacity-75 hover:opacity-100'
                                                                : 'border-l-transparent bg-white hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <div className="min-w-0">
                                                        <div className="flex items-center gap-1.5">
                                                            <span className={`shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded-sm text-[9px] font-black text-white ${
                                                                item.course.isBoss
                                                                    ? 'bg-rose-600'
                                                                    : item.course.challengeType === 'quiz'
                                                                        ? 'bg-rose-500'
                                                                        : 'bg-[#db2777]'
                                                            }`}>
                                                                {item.course.isBoss ? '期末' : item.course.challengeType === 'quiz' ? '测验' : '作业'}
                                                            </span>
                                                            <span className="text-xs font-black text-slate-900 truncate">{item.course.name}</span>
                                                        </div>
                                                        <div className="text-[10px] font-semibold text-slate-500 truncate mt-0.5">
                                                            {item.day} {item.course.isBoss ? item.course.time : `${item.course.slot}节`} · {item.course.challengeText.replace(/^(?:🧪|📝|☕|🔥)\s*/u, '')}
                                                        </div>
                                                    </div>
                                                    <span className={`shrink-0 text-[10px] font-black ${
                                                        isCurrentActive
                                                            ? 'text-[#4f46e5]'
                                                            : done
                                                                ? 'text-emerald-600'
                                                                : 'text-rose-500'
                                                    }`}>
                                                        {isCurrentActive ? '当前' : done ? '已通 ✓' : '前往 ›'}
                                                    </span>
                                                </button>
                                            );
                                        })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </aside>

                    {/* 右栏 / 移动端主体：21:9 全面屏自动舒展占满 100dvh 无需多余滑动 */}
                    <section className="flex-1 min-w-0 flex flex-col justify-between lg:justify-start">
                        <div className={`px-2.5 pb-1.5 shrink-0 ${nativeApp ? '' : 'lg:px-0 lg:pb-2'}`}>
                            <div className="rounded-xl overflow-hidden flat-card bg-white">
                                {/* 非对称斜切双翼街机顶幅：左 68% 薄荷绿主标 + 右 32% 深蓝斜切副标翼 */}
                                <div className="relative bg-[#10b981] flex items-stretch overflow-hidden">
                                    <div className="pointer-events-none absolute left-3 top-0 bottom-0 w-3 bg-[#34d399] -skew-x-12 opacity-60" />
                                    <div className="pointer-events-none absolute left-8 top-0 bottom-0 w-1.5 bg-white/30 -skew-x-12" />
                                    <div className="relative z-10 flex-1 pl-4 lg:pl-6 pr-2 py-1.5 lg:py-2.5 flex items-center gap-2">
                                        <span className="text-lg lg:text-2xl font-black italic tracking-wider text-white arcade-stroke leading-none">
                                            AREA SELECT
                                        </span>
                                    </div>
                                    <div className="relative z-10 shrink-0 w-[138px] lg:w-[220px] pl-6 pr-3 lg:pr-5 bg-slate-900 cut-wing-right flex flex-col items-end justify-center">
                                        <span className="text-[9.5px] lg:text-[11px] font-black tracking-[0.2em] text-[#34d399] leading-tight">
                                            选择课表区域
                                        </span>
                                        <span className="hidden lg:block text-[9.5px] font-mono font-bold text-slate-400 leading-tight mt-0.5">
                                            {effectiveWeek === 0 ? 'ALL WEEKS' : `WEEK ${String(effectiveWeek).padStart(2, '0')} · ${weekRangeText}`}
                                        </span>
                                    </div>
                                </div>

                                {isBossWeek && (
                                    <div className="hazard-stripe px-2.5 py-1 flex items-center justify-center gap-1.5 text-white overflow-hidden">
                                        <span className="shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded-sm bg-slate-950/90 text-[#fde047] text-[9.5px] font-black tracking-wider">
                                            ⚠ PERFECT CHALLENGE
                                        </span>
                                        <span className="truncate text-[9.5px] sm:text-[10.5px] font-black">
                                            {examSummary?.nextExam
                                                ? `期末魔王周 · 下一场「${examSummary.nextExam.name}」${examSummary.nextExam.countdownText}`
                                                : '期末魔王周 · LIFE ≥ 1 完走通关'}
                                        </span>
                                    </div>
                                )}

                                {/* 周次快速切换条 */}
                                <div className="px-2 py-1.5 bg-[#f8fafc] border-y border-slate-200 flex items-center justify-between gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => stepWeek(-1)}
                                        disabled={effectiveWeek === 1}
                                        aria-label="上一周"
                                        className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-black disabled:opacity-40 cursor-pointer transition"
                                    >
                                        ‹ 上周
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => setWeekModalOpen(true)}
                                        className="flex-1 min-w-0 px-2.5 py-1 rounded bg-white hover:bg-slate-50 border border-slate-300 flex items-center justify-center gap-1.5 cursor-pointer transition"
                                    >
                                        <span className="text-xs font-black text-slate-800 truncate">
                                            {effectiveWeek === 0 ? '全学期汇总' : `第 ${effectiveWeek} 周`}
                                        </span>
                                        {effectiveWeek > 0 && (
                                            <span className="text-[10px] font-mono font-bold text-slate-500 hidden sm:inline">
                                                {weekRangeText}
                                            </span>
                                        )}
                                        <span className={`shrink-0 px-1.5 py-0.5 rounded-sm text-[9px] font-black text-white ${
                                            effectiveWeek === 0
                                                ? 'bg-[#4f46e5]'
                                                : weekRelation === 'current'
                                                    ? 'bg-[#10b981]'
                                                    : weekRelation === 'past'
                                                        ? (weekTotalCourses > 0 && weekClearedCourses < weekTotalCourses ? 'bg-slate-600' : 'bg-[#10b981]')
                                                        : 'bg-[#f43f5e]'
                                        }`}>
                                            {effectiveWeek === 0
                                                ? '全周'
                                                : weekRelation === 'current'
                                                    ? '本周'
                                                    : weekRelation === 'past'
                                                        ? (weekTotalCourses > 0 && weekClearedCourses < weekTotalCourses ? '已结束' : '已完走')
                                                        : '未开始'}
                                        </span>
                                    </button>

                                    <div className="flex items-center gap-1">
                                        {(effectiveWeek !== currentWeek || activeDayIdx !== todayIdx) && (
                                            <button
                                                type="button"
                                                onClick={jumpToTodayAndActiveClass}
                                                className="px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-[#4f46e5] text-[10px] font-black cursor-pointer transition whitespace-nowrap"
                                                title="回到本周今日并自动定位当前/下一节课"
                                            >
                                                {effectiveWeek !== currentWeek ? '回本周' : '回今日'}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => stepWeek(1)}
                                            disabled={effectiveWeek >= maxWeeks}
                                            aria-label="下一周"
                                            className="px-2.5 py-1 rounded bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-[11px] font-black disabled:opacity-40 cursor-pointer transition"
                                        >
                                            下周 ›
                                        </button>
                                    </div>
                                </div>

                                {/* 7 日切换滑块条（仅跑图模式显示；周表模式已同屏展开 7 天） */}
                                {viewMode === 'track' && (
                                <div className="relative px-2 py-1.5 bg-white flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => scrollToDay(activeDayIdx - 1)}
                                        aria-label="上一天"
                                        title="上一天 (←)"
                                        className="hidden lg:flex shrink-0 w-7 h-7 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 hover:text-[#4f46e5] text-slate-600 items-center justify-center text-sm font-black cursor-pointer transition"
                                    >
                                        ‹
                                    </button>
                                    <div className="relative flex-1 grid grid-cols-7">
                                        <div
                                            className="pointer-events-none absolute inset-y-0 left-0 rounded-md bg-[#4f46e5]"
                                            style={{
                                                width: `${100 / Math.max(1, areas.length)}%`,
                                                transform: `translate3d(${activeDayIdx * 100}%, 0, 0)`,
                                                transition: 'transform 360ms cubic-bezier(0.25, 1, 0.5, 1)',
                                                willChange: 'transform',
                                            }}
                                        />
                                        {areas.map((day, idx) => {
                                            const isActive = idx === activeDayIdx;
                                            const pend = day.courses.filter(x => isChallenge(x) && x.status !== 'clear').length;
                                            return (
                                                <button
                                                    key={day.id}
                                                    type="button"
                                                    ref={(el) => { dayBtnRefs.current[idx] = el; }}
                                                    onClick={() => scrollToDay(idx, true)}
                                                    className="relative z-10 py-1.5 text-xs font-black flex items-center justify-center gap-1 cursor-pointer focus:outline-none rounded-md hover:bg-slate-100/60 transition-colors"
                                                >
                                                    <span
                                                        className={`day-btn-label inline-block ${isActive ? 'text-white' : 'text-slate-700'}`}
                                                        style={{ transform: isActive ? 'scale(1.12)' : 'scale(1)' }}
                                                    >
                                                        {day.short}
                                                    </span>
                                                    {pend > 0 && <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />}
                                                </button>
                                            );
                                        })}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => scrollToDay(activeDayIdx + 1)}
                                        aria-label="下一天"
                                        title="下一天 (→)"
                                        className="hidden lg:flex shrink-0 w-7 h-7 rounded border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 hover:text-[#4f46e5] text-slate-600 items-center justify-center text-sm font-black cursor-pointer transition"
                                    >
                                        ›
                                    </button>
                                </div>
                                )}
                            </div>
                        </div>

                {/* 5. 视图主体：周表 7日总览网格 或 7日跑图轮播 */}
                {viewMode === 'week' ? (
                    <div className={`px-2.5 pb-1.5 flex-1 min-h-0 flex flex-col ${nativeApp ? '' : 'lg:px-0 lg:pb-0 lg:pt-1'}`}>
                        <div className="rounded-xl flat-card bg-white overflow-hidden flex flex-col flex-1 min-h-0">
                            {/* 7日表头 */}
                            <div className="grid grid-cols-[26px_repeat(7,minmax(0,1fr))] lg:grid-cols-[44px_repeat(7,minmax(0,1fr))] bg-slate-900 text-white border-b border-slate-800 shrink-0">
                                <div className="py-1.5 lg:py-2 text-center text-[9px] lg:text-[10px] font-mono font-black text-slate-400">
                                    节
                                </div>
                                {areas.map((d, dIdx) => {
                                    const isTodayCol = d.isToday;
                                    const isActiveCol = dIdx === activeDayIdx;
                                    return (
                                        <button
                                            key={`wh_${d.id}`}
                                            type="button"
                                            onClick={() => {
                                                setViewMode('track');
                                                scrollToDay(dIdx);
                                            }}
                                            className={`py-1 lg:py-1.5 text-center transition cursor-pointer border-l border-slate-800 ${
                                                isTodayCol
                                                    ? 'bg-[#4f46e5] text-white'
                                                    : isActiveCol
                                                        ? 'bg-slate-800 text-emerald-300'
                                                        : 'hover:bg-slate-800 text-slate-200'
                                            }`}
                                        >
                                            <div className="text-[10px] lg:text-xs font-black leading-tight">
                                                {d.short}
                                            </div>
                                            {d.dateLabel && (
                                                <div className={`hidden lg:block text-[9px] font-mono leading-tight ${isTodayCol ? 'text-indigo-100' : 'text-slate-400'}`}>
                                                    {d.dateLabel}
                                                </div>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* 5 时段 × 7 天课程网格 */}
                            {weekTotalCourses === 0 ? (
                                <div className="flex-1 flex flex-col items-center justify-center py-10 lg:min-h-[380px] text-center space-y-2 px-4">
                                    <div className="text-3xl">☕</div>
                                    <div className="text-sm font-black text-slate-800">
                                        {effectiveWeek === 0 ? '暂无排课记录' : `第 ${effectiveWeek} 周无排课 · 0.0 km`}
                                    </div>
                                    <div className="text-xs font-semibold text-slate-500">
                                        可以切换其他教学周，或点击上方「＋」自由添加课程
                                    </div>
                                    <div className="flex items-center gap-2 pt-1">
                                        {effectiveWeek !== currentWeek && (
                                            <button
                                                type="button"
                                                onClick={jumpToTodayAndActiveClass}
                                                className="flat-btn px-3.5 py-1.5 rounded bg-[#4f46e5] text-white text-xs font-black cursor-pointer"
                                            >
                                                🎯 回到本周
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={() => openAddModalForDay(areas[activeDayIdx]?.id)}
                                            className="flat-btn px-3.5 py-1.5 rounded bg-[#10b981] text-white text-xs font-black cursor-pointer"
                                        >
                                            ＋ 添加课程
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex-1 min-h-0 overflow-y-auto flex flex-col divide-y divide-slate-100">
                                    {WEEK_GRID_BANDS.map((band, bandIdx) => (
                                        <div
                                            key={band.id}
                                            className="flex-1 grid grid-cols-[26px_repeat(7,minmax(0,1fr))] lg:grid-cols-[44px_repeat(7,minmax(0,1fr))] divide-x divide-slate-100"
                                        >
                                            <div className="py-1 px-0.5 bg-slate-50 flex flex-col items-center justify-center text-center select-none">
                                                <span className="text-[8.5px] lg:text-[10px] font-mono font-black text-slate-700 leading-tight">
                                                    {band.label}
                                                </span>
                                                <span className="hidden lg:block text-[8.5px] font-mono font-bold text-slate-400 leading-tight mt-0.5">
                                                    {band.sub}
                                                </span>
                                            </div>
                                            {areas.map((d, dIdx) => {
                                                const cellCourses = d.courses
                                                    .map((c, cIdx) => ({ c, cIdx }))
                                                    .filter(({ c }) => getCourseBandIndex(c) === bandIdx);
                                                return (
                                                    <div
                                                        key={`wc_${d.id}_${band.id}`}
                                                        className={`min-h-[54px] lg:min-h-[78px] p-0.5 lg:p-1 flex flex-col gap-0.5 ${
                                                            d.isToday ? 'bg-indigo-50/50' : 'bg-white'
                                                        }`}
                                                    >
                                                        {cellCourses.length === 0 ? (
                                                            <button
                                                                type="button"
                                                                aria-label={`查看${d.day}跑图`}
                                                                onClick={() => {
                                                                    setViewMode('track');
                                                                    scrollToDay(dIdx);
                                                                }}
                                                                className="w-full h-full min-h-[48px] lg:min-h-[70px] rounded hover:bg-slate-100/80 transition cursor-pointer"
                                                            />
                                                        ) : (
                                                            cellCourses.map(({ c, cIdx }) => {
                                                                const accent = c.isBoss
                                                                    ? '#e11d48'
                                                                    : c.challengeType === 'quiz'
                                                                        ? '#e11d48'
                                                                        : c.challengeType === 'hw'
                                                                            ? '#db2777'
                                                                            : (c.color || '#4f46e5');
                                                                const isNow = c.status === 'now';
                                                                const isClear = c.status === 'clear';
                                                                return (
                                                                    <button
                                                                        key={`wcell_${c.id}`}
                                                                        type="button"
                                                                        title={`${c.name} (${c.time}${c.room ? ` · ${c.room}` : ''})`}
                                                                        onClick={() => {
                                                                            setSelectedNodeByDay(prev => ({ ...prev, [d.id]: cIdx }));
                                                                            setViewMode('track');
                                                                            scrollToDay(dIdx);
                                                                        }}
                                                                        className={`week-grid-cell w-full flex-1 text-left rounded px-1 py-0.5 lg:px-1.5 lg:py-1 border-l-[3px] transition cursor-pointer overflow-hidden flex flex-col justify-between ${
                                                                            isNow
                                                                                ? 'bg-rose-50 ring-1 ring-rose-400'
                                                                                : isClear
                                                                                    ? 'bg-emerald-50/80 hover:bg-emerald-100/80'
                                                                                    : c.isBoss
                                                                                        ? 'bg-rose-50/90 hover:bg-rose-100/90'
                                                                                        : 'bg-slate-50 hover:bg-indigo-50/80'
                                                                        }`}
                                                                        style={{ borderLeftColor: accent }}
                                                                    >
                                                                        <div className="text-[8.5px] lg:text-[10.5px] font-black text-slate-900 leading-tight line-clamp-2 break-all">
                                                                            {c.name}
                                                                        </div>
                                                                        <div className="flex items-center justify-between gap-0.5 mt-0.5">
                                                                            <span className="text-[7.5px] lg:text-[9px] font-semibold text-slate-500 truncate">
                                                                                {c.room || c.slot}
                                                                            </span>
                                                                            {isNow ? (
                                                                                <span className="shrink-0 px-0.5 rounded-sm bg-rose-600 text-white text-[7px] lg:text-[8px] font-black">
                                                                                    NOW
                                                                                </span>
                                                                            ) : isClear ? (
                                                                                <span className="shrink-0 text-[8px] lg:text-[9px] font-black text-emerald-600">
                                                                                    ✓
                                                                                </span>
                                                                            ) : c.isBoss ? (
                                                                                <span className="shrink-0 text-[7.5px] font-black text-rose-600">
                                                                                    🔥
                                                                                </span>
                                                                            ) : null}
                                                                        </div>
                                                                    </button>
                                                                );
                                                            })
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* 底部速览栏 */}
                            <div className="shrink-0 px-2.5 py-1.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10px] font-bold text-slate-500">
                                <span>
                                    本周共 {weekTotalCourses} 节
                                    {weeklyStats?.avgLevel > 0 ? ` · 均定 ${weeklyStats.avgLevel}` : ''}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setViewMode('track')}
                                    className="text-[#4f46e5] hover:underline font-black cursor-pointer"
                                >
                                    返回跑图 ›
                                </button>
                            </div>
                        </div>
                    </div>
                ) : (
                <div className={`relative pt-1 pb-1.5 mt-0 mb-auto lg:mb-0 ${nativeApp ? '' : 'lg:flex-1 lg:flex lg:flex-col lg:px-0 lg:pt-1 lg:pb-0'}`}>
                    {/* 安卓/移动端专属：左右悬浮切天按键（位于轨道卡片与下方详情页签交界处，零遮挡） */}
                    <button
                        type="button"
                        onClick={() => scrollToDay(activeDayIdx - 1)}
                        aria-label="上一天"
                        className={`${nativeApp ? 'flex' : 'flex lg:hidden'} absolute left-0.5 top-[184px] z-30 w-8 h-9 rounded-r-xl rounded-l-md bg-[#4f46e5]/90 active:bg-[#4338ca] text-white border border-indigo-400/50 shadow-md items-center justify-center text-sm font-black cursor-pointer transition`}
                    >
                        ◀
                    </button>
                    <button
                        type="button"
                        onClick={() => scrollToDay(activeDayIdx + 1)}
                        aria-label="下一天"
                        className={`${nativeApp ? 'flex' : 'flex lg:hidden'} absolute right-0.5 top-[184px] z-30 w-8 h-9 rounded-l-xl rounded-r-md bg-[#4f46e5]/90 active:bg-[#4338ca] text-white border border-indigo-400/50 shadow-md items-center justify-center text-sm font-black cursor-pointer transition`}
                    >
                        ▶
                    </button>

                    <div
                        onMouseDown={handleMouseDown}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                        className={`overflow-hidden select-none lg:select-text lg:flex-1 lg:flex lg:flex-col ${isDragging ? 'cursor-grabbing' : 'cursor-grab lg:cursor-default'}`}
                    >
                        <div
                            className="flex lg:flex-1"
                            style={{
                                transform: `translate3d(calc(${-activeDayIdx * 100}% + ${dragX}px), 0, 0)`,
                                transition: isDragging ? 'none' : 'transform 360ms cubic-bezier(0.25, 1, 0.5, 1)',
                                willChange: 'transform',
                            }}
                        >
                        {areas.map((d, dayIndex) => {
                            const count = d.courses.length;
                            const cleared = d.courses.filter(c => c.status === 'clear').length;
                            const quizCnt = d.courses.filter(c => c.challengeType === 'quiz').length;
                            const hwCnt = d.courses.filter(c => c.challengeType === 'hw').length;
                            const arch = d.profile?.archetype || 'rest';
                            const defaultIdx = findBestActiveCourseIdx(d.courses);
                            const selIdx = count > 0 ? Math.min(selectedNodeByDay[d.id] ?? defaultIdx, count - 1) : 0;
                            const active = count > 0 ? d.courses[selIdx] : null;
                            const trackLayout = computeDayTrackLayout(d.courses, dayIndex, weekRelation);
                            const progressPct = (count > 0 && cleared === count)
                                ? 100
                                : trackLayout.progressPct;
                            const isFinishedTrack = count > 0 && (progressPct >= 100 || cleared === count);

                            return (
                                <div key={d.id} className={`w-full shrink-0 lg:flex lg:flex-col ${nativeApp ? 'px-2.5' : 'px-2.5 lg:px-0'}`}>
                                <article
                                    data-slide={dayIndex}
                                    className="w-full space-y-1.5 lg:space-y-2.5 lg:flex-1 lg:flex lg:flex-col"
                                >
                                    {/* 宽银幕斜切景框：无重复耳标，右侧斜切深色 HUD 遥测翼显示里程与难度等级 */}
                                    <div className={`relative rounded-xl overflow-hidden border border-slate-300 shadow-sm flex items-stretch text-white bg-slate-900 ${
                                        nativeApp ? 'h-[78px]' : 'h-[78px] lg:h-[124px]'
                                    }`}>
                                        <svg
                                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                                            viewBox="0 0 420 110"
                                            preserveAspectRatio="none"
                                            dangerouslySetInnerHTML={{ __html: renderAreaSceneSvg(arch, d.id, d.sceneVariant) }}
                                        />
                                        <div
                                            className="absolute inset-0 pointer-events-none"
                                            style={{ background: 'linear-gradient(90deg, rgba(10,14,28,0.92) 0%, rgba(10,14,28,0.78) 58%, rgba(10,14,28,0.25) 100%)' }}
                                        />
                                        {/* 左侧宽银幕主信息 */}
                                        <div className="relative z-10 flex-1 min-w-0 p-2 lg:p-3.5 flex flex-col justify-between">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-white/15 border border-white/20 text-[9.5px] font-mono font-black">
                                                    {d.day}{d.dateLabel ? ` ${d.dateLabel}` : ''}
                                                </span>
                                                <span className="font-black text-sm lg:text-base truncate drop-shadow">{d.areaName}</span>
                                            </div>
                                            <p className="text-[10px] lg:text-[11px] leading-snug text-slate-100/95 font-medium line-clamp-1 lg:line-clamp-2 drop-shadow">
                                                {d.story}
                                            </p>
                                            <div className="flex items-center gap-1">
                                                {quizCnt > 0 && (
                                                    <span className="px-1.5 py-0.5 rounded-sm bg-rose-600 text-[9.5px] font-black">
                                                        🧪 {quizCnt}测验
                                                    </span>
                                                )}
                                                {hwCnt > 0 && (
                                                    <span className="px-1.5 py-0.5 rounded-sm bg-[#db2777] text-white text-[9.5px] font-black">
                                                        📝 {hwCnt}作业
                                                    </span>
                                                )}
                                                {count === 0 ? (
                                                    <span className="px-1.5 py-0.5 rounded-sm bg-[#4f46e5] text-[9.5px] font-black">
                                                        FREE DAY
                                                    </span>
                                                ) : (
                                                    <span className="px-1.5 py-0.5 rounded-sm bg-slate-950/75 text-[9.5px] font-mono font-black">
                                                        均定 {d.profile.avgLv}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        {/* 右侧斜切 HUD 遥测面板 */}
                                        <div className="relative z-10 shrink-0 w-[108px] lg:w-[162px] pl-5 pr-2.5 lg:pr-3.5 py-2 lg:py-3 bg-slate-950/90 cut-wing-right flex flex-col items-end justify-between border-l-2 border-white/10">
                                            <span
                                                className="px-1.5 py-0.5 rounded-sm text-[8.5px] lg:text-[9.5px] font-mono font-black text-white leading-tight whitespace-nowrap"
                                                style={{ background: d.badgeColor }}
                                            >
                                                <span className="lg:hidden">{String(d.tierLabel || '').split('·').pop()?.trim() || d.tierLabel}</span>
                                                <span className="hidden lg:inline">{d.tierLabel}</span>
                                            </span>
                                            <div className="text-right">
                                                <div
                                                    className="text-lg lg:text-2xl font-black italic leading-none text-[#34d399]"
                                                    style={{ fontFamily: '"Barlow", system-ui, sans-serif' }}
                                                >
                                                    {count > 0 ? d.totalKm.replace(' km', '') : '0.0'}
                                                    <span className="text-[10px] lg:text-xs not-italic text-emerald-200 ml-0.5">km</span>
                                                </div>
                                                <div className="text-[9px] lg:text-[10px] font-mono font-bold text-slate-400 mt-0.5">
                                                    {count > 0 ? `CLEAR ${cleared}/${count}` : 'REST DAY'}
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {count === 0 ? (
                                        <div className="rounded-lg border-2 border-dashed border-slate-300 bg-white text-slate-900 py-7 lg:flex-1 lg:min-h-[346px] lg:flex lg:flex-col lg:items-center lg:justify-center text-center space-y-2 shadow-sm">
                                            <div className="text-3xl">{isBossWeek ? '🛡' : '☕'}</div>
                                            <div className="text-sm font-black">
                                                {isBossWeek ? '今日无考试安排 · 备考休整' : '今日无排课 · 0.0 km'}
                                            </div>
                                            <div className="text-xs font-semibold text-slate-500">
                                                {isBossWeek ? '安心梳理考点与笔记，为下一场期末魔王曲蓄力！' : '今日为自由休整圣域，安心去机厅出勤！'}
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => openAddModalForDay(d.id)}
                                                className="flat-btn mt-1 px-4 py-1.5 rounded bg-[#10b981] hover:bg-emerald-400 text-white text-xs font-black cursor-pointer"
                                            >
                                                ＋ 给{d.day}自由添加一门课
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            {/* 双切角街机仪表盘轨道舱 + 箭头形 START/GOAL + 舞萌八边形音符节点 */}
                                            <div className="p-[1.5px] bg-slate-300/90 hud-chamfer shadow-sm">
                                            <div className="hud-chamfer p-2 lg:p-3 bg-white">
                                                <div className="flex items-center justify-between text-[9.5px] lg:text-[10px] font-black mb-1.5 lg:mb-2">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="pl-2 pr-3 py-0.5 bg-[#4f46e5] text-white chevron-start">START</span>
                                                        <span className="font-mono text-[9.5px] text-slate-500 font-bold">{trackLayout.startLabel}</span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5">
                                                        <span className="font-mono text-[9.5px] text-slate-500 font-bold">{trackLayout.endLabel}</span>
                                                        <span className={`pl-3 pr-2 py-0.5 text-white chevron-goal ${isFinishedTrack ? 'bg-[#10b981]' : 'bg-[#f43f5e]'}`}>
                                                            {isFinishedTrack ? 'GOAL ✓' : 'GOAL'}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className={`relative ${nativeApp ? 'h-[68px]' : 'h-[68px] lg:h-[94px]'}`}>
                                                    {/* 轨道底条 + 实时时间进度 + 每门课/考试的真实占据时段变色 */}
                                                    <div className="absolute left-2 right-2 bottom-2 h-2 rounded-full track-road border border-amber-400/70 overflow-hidden">
                                                        <div
                                                            className="h-full bg-[#10b981] transition-all duration-500"
                                                            style={{ width: `${progressPct.toFixed(1)}%` }}
                                                        />
                                                        {trackLayout.nodes.map((node, idx) => {
                                                            const c = d.courses[idx];
                                                            if (!c) return null;
                                                            const isSelSeg = idx === selIdx;
                                                            return (
                                                                <button
                                                                    key={`seg_${c.id}`}
                                                                    type="button"
                                                                    title={`${c.name} (${c.time})`}
                                                                    onClick={() => setSelectedNodeByDay(prev => ({ ...prev, [d.id]: idx }))}
                                                                    className={`absolute inset-y-0 z-10 border-x border-white/80 cursor-pointer transition-opacity ${isSelSeg ? 'opacity-100 ring-1 ring-slate-900/70' : 'opacity-80 hover:opacity-100'}`}
                                                                    style={{
                                                                        left: `${node.startPct.toFixed(2)}%`,
                                                                        width: `${Math.max(2, node.endPct - node.startPct).toFixed(2)}%`,
                                                                        backgroundColor: node.segColor,
                                                                    }}
                                                                />
                                                            );
                                                        })}
                                                    </div>
                                                    {/* 当前时刻指示点 */}
                                                    <div
                                                        className="absolute bottom-[4px] z-20 -translate-x-1/2 transition-all duration-500 pointer-events-none"
                                                        style={{ left: `calc(8px + (100% - 16px) * ${(progressPct / 100).toFixed(4)})` }}
                                                    >
                                                        <div
                                                            className={`w-3.5 h-3.5 rounded-full border-2 border-white shadow ${
                                                                isFinishedTrack
                                                                    ? 'bg-[#10b981]'
                                                                    : d.isToday
                                                                        ? 'bg-[#f43f5e]'
                                                                        : 'bg-slate-400'
                                                            }`}
                                                        />
                                                    </div>
                                                    {/* 按真实时间点定位的课程/考试方块（手机端 36px + 清晰路牌杆留白） */}
                                                    {d.courses.map((c, idx) => {
                                                        const nodePos = trackLayout.nodes[idx];
                                                        if (!nodePos) return null;
                                                        const isSel = idx === selIdx;
                                                        const jUrl = jacketMap[c.id] || '';
                                                        const ringCls = c.isBoss && c.status !== 'clear'
                                                            ? 'border-rose-500 boss-pulse'
                                                            : c.status === 'now'
                                                                ? 'border-rose-500'
                                                                : c.status === 'clear'
                                                                    ? 'border-[#10b981]'
                                                                    : c.challengeType === 'hw'
                                                                        ? 'border-[#db2777]'
                                                                        : c.challengeType === 'quiz'
                                                                            ? 'border-rose-500'
                                                                            : 'border-slate-300';
                                                        const selRingCls = c.isBoss || c.challengeType === 'quiz'
                                                            ? 'ring-rose-500'
                                                            : c.challengeType === 'hw'
                                                                ? 'ring-[#db2777]'
                                                                : c.status === 'clear'
                                                                    ? 'ring-[#10b981]'
                                                                    : 'ring-[#4f46e5]';
                                                        const tag = c.isBoss
                                                            ? '魔王'
                                                            : c.challengeType === 'quiz'
                                                                ? '测验'
                                                                : c.challengeType === 'hw'
                                                                    ? '作业'
                                                                    : '';
                                                        const nodeRemLife = c.isBoss ? getRemainingLife(c) : 0;
                                                        return (
                                                            <button
                                                                key={c.id}
                                                                type="button"
                                                                onClick={() => setSelectedNodeByDay(prev => ({ ...prev, [d.id]: idx }))}
                                                                className={`group absolute bottom-[16px] -translate-x-1/2 flex flex-col items-center cursor-pointer focus:outline-none ${isSel ? 'z-20' : 'z-10 hover:z-30'}`}
                                                                style={{ left: `calc(8px + (100% - 16px) * ${(nodePos.nodePct / 100).toFixed(4)})` }}
                                                            >
                                                                {/* 桌面端零延迟悬停速览浮层（不打扰手机端） */}
                                                                <div className="hidden lg:block pointer-events-none absolute bottom-full mb-1.5 left-1/2 -translate-x-1/2 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-120 z-40 whitespace-nowrap">
                                                                    <div className="px-2.5 py-1 rounded bg-slate-900 text-white text-[10.5px] font-bold shadow-md border border-slate-700 text-left">
                                                                        <div className="font-black text-white leading-tight">{c.name}</div>
                                                                        <div className="text-[9.5px] font-mono text-slate-300 leading-tight mt-0.5">
                                                                            {c.time}{c.room ? ` · ${c.room}` : ''}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                {c.status === 'now' && (
                                                                    <span className="runner-bob mb-0.5 px-1 bg-rose-600 text-white text-[8px] lg:text-[9px] font-black leading-tight">
                                                                        NOW
                                                                    </span>
                                                                )}
                                                                {/* 现代圆角矩形课程节点 */}
                                                                <div
                                                                    className={`rounded-md border-[1.5px] ${
                                                                        nativeApp ? 'w-[36px] h-[36px]' : 'w-[36px] h-[36px] lg:w-[62px] lg:h-[62px]'
                                                                    } ${ringCls} ${
                                                                        isSel ? `scale-105 shadow-md ring-2 ring-offset-1 ${selRingCls}` : 'shadow-sm lg:hover:-translate-y-0.5 lg:hover:shadow'
                                                                    } transition relative overflow-hidden bg-white`}
                                                                >
                                                                    {c.status !== 'clear' ? (
                                                                        <div className={`w-full h-full ${c.isBoss ? 'bg-slate-950' : c.status === 'now' ? 'bg-rose-50' : 'bg-white'} flex flex-col items-center justify-center`}>
                                                                            <span className={`text-[18px] lg:text-[28px] font-black leading-none ${c.isBoss || c.status === 'now' ? 'q-mark-now' : 'q-mark-locked'}`}>
                                                                                ?
                                                                            </span>
                                                                            <span className={`text-[7.5px] lg:text-[9px] font-black leading-none mt-0.5 ${c.isBoss ? 'text-[#facc15]' : 'text-slate-900'}`}>
                                                                                {c.isBoss ? `♥${nodeRemLife}` : c.slot}
                                                                            </span>
                                                                        </div>
                                                                    ) : (
                                                                        <>
                                                                            <CourseJacketArt course={c} size={nativeApp ? 'sm' : 'lg'} showBadges={false} className="w-full h-full" />
                                                                            <span className="absolute bottom-0 inset-x-0 bg-slate-950/90 text-white text-[7.5px] lg:text-[9px] font-black text-center leading-tight py-0.5">
                                                                                {c.slot}
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                    {c.status === 'clear' && (
                                                                        <span className="absolute top-0 right-0 px-0.5 lg:px-1 bg-[#10b981] text-white text-[7.5px] lg:text-[9px] font-black leading-tight">
                                                                            ✓
                                                                        </span>
                                                                    )}
                                                                    {tag && (
                                                                        <span className={`absolute top-0 left-0 px-0.5 lg:px-1 ${
                                                                            c.isBoss
                                                                                ? 'bg-rose-600'
                                                                                : c.challengeType === 'quiz'
                                                                                    ? 'bg-rose-600'
                                                                                    : 'bg-[#db2777]'
                                                                        } text-white text-[7px] lg:text-[8px] font-black leading-tight`}>
                                                                            {tag}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <div className={`w-[1.5px] h-2.5 lg:h-2 transition-colors ${isSel ? 'bg-slate-800' : 'bg-slate-400'}`} />
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                {/* 真实时间刻度尺 */}
                                                <div className="relative h-3.5 mx-2 mt-0.5 select-none pointer-events-none">
                                                    {trackLayout.ticks.map((tk) => (
                                                        <div
                                                            key={tk.label}
                                                            className="absolute top-0 flex flex-col items-center -translate-x-1/2"
                                                            style={{ left: `${tk.pct.toFixed(2)}%` }}
                                                        >
                                                            <span className="w-px h-1 bg-slate-300" />
                                                            <span className="text-[8.5px] font-mono font-bold text-slate-400 leading-none mt-0.5">
                                                                {tk.label}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                                </div>
                                            </div>

                                            {active && (() => {
                                                const isBoss = Boolean(active.isBoss);
                                                const remLife = isBoss ? getRemainingLife(active) : 0;
                                                const maxLife = isBoss ? active.bossMaxLife : 1;

                                                return (
                                                    <CourseDetailTabCard
                                                        key={active.id}
                                                        course={active}
                                                        jacketUrl={jacketMap[active.id] || ''}
                                                        remLife={remLife}
                                                        maxLife={maxLife}
                                                        onDelete={() => handleDeleteCourse(d.id, active.id, active.isCustom)}
                                                        onComplete={() => handleCompleteCourse(d, active)}
                                                    />
                                                );
                                            })()}
                                        </>
                                    )}
                                </article>
                                </div>
                            );
                        })}
                        </div>
                    </div>
                </div>
                )}

                {/* 移动端专属：超紧凑本周概览 + 下一条待通课题曲（双行 56px，确保真机一屏免翻完整可见） */}
                <div className={`${nativeApp ? 'block' : 'lg:hidden'} mt-auto px-2.5 pt-1 pb-2`}>
                    <div className="rounded-lg overflow-hidden flat-card bg-white">
                        {/* 第 1 行：里程 / 完走 / 待通 + 期末周一键直达 */}
                        <div className="px-2.5 py-1.5 bg-slate-800 text-white flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-[10px] font-mono font-black min-w-0 truncate">
                                <span className="text-indigo-200">{(weekTotalCourses * 2).toFixed(1)}km</span>
                                <span className="text-slate-500">·</span>
                                <span className="text-emerald-300">完走 {weekClearedCourses}/{weekTotalCourses}</span>
                                <span className="text-slate-500">·</span>
                                <span className="text-rose-300">待通 {weekPendingChallenges}曲</span>
                            </div>
                            <span className="shrink-0 px-1.5 py-0.5 rounded-sm bg-white/15 text-slate-100 text-[9px] font-black">
                                {weekPhaseLabel}
                            </span>
                        </div>
                        {/* 第 2 行：仅展示下一条最紧急待通课题曲（点一下直达） */}
                        {(() => {
                            const nextItem = weekChallengeList.find(it => it.course.status !== 'clear') || weekChallengeList[0];
                            if (!nextItem) {
                                return (
                                    <div className="px-2.5 py-1 text-center text-[10px] font-bold text-slate-400">
                                        ☕ 本周无待交作业或测验 · 顺风巡航
                                    </div>
                                );
                            }
                            const done = nextItem.course.status === 'clear';
                            return (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setSelectedNodeByDay(prev => ({ ...prev, [nextItem.dayId]: nextItem.courseIdx }));
                                        setViewMode('track');
                                        scrollToDay(nextItem.dayIdx);
                                    }}
                                    className="w-full text-left px-2.5 py-1.5 flex items-center justify-between gap-2 bg-white active:bg-slate-50 cursor-pointer"
                                >
                                    <div className="flex items-center gap-1.5 min-w-0">
                                        <span className={`shrink-0 whitespace-nowrap px-1.5 py-0.5 rounded-sm text-[8.5px] font-black text-white ${
                                            nextItem.course.isBoss
                                                ? 'bg-rose-600'
                                                : nextItem.course.challengeType === 'quiz'
                                                    ? 'bg-rose-500'
                                                    : 'bg-[#db2777]'
                                        }`}>
                                            {nextItem.course.isBoss ? '期末' : nextItem.course.challengeType === 'quiz' ? '测验' : '作业'}
                                        </span>
                                        <span className="text-[11px] font-black text-slate-900 truncate">{nextItem.course.name}</span>
                                        <span className="shrink-0 text-[9.5px] font-mono font-bold text-slate-400">
                                            {nextItem.day}
                                        </span>
                                    </div>
                                    <span className={`shrink-0 text-[9.5px] font-black ${done ? 'text-emerald-600' : 'text-rose-500'}`}>
                                        {done ? '已通 ✓' : weekChallengeList.length > 1 ? `1/${weekChallengeList.length} 前往 ›` : '前往 ›'}
                                    </span>
                                </button>
                            );
                        })()}
                    </div>
                </div>
                    </section>
                </div>
            </div>

            {/* 1~20 教学周网格选择弹窗 */}
            {weekModalOpen && (
                <div
                    onClick={(e) => { if (e.target === e.currentTarget) setWeekModalOpen(false); }}
                    className="fixed inset-0 z-50 arcade-backdrop flex items-center justify-center p-3"
                >
                    <div className="reward-pop w-full max-w-[390px] rounded-xl arcade-modal-shell bg-white text-slate-900 overflow-hidden">
                        <div className="bg-slate-900 text-white px-4 py-2.5 border-b-2 border-slate-900 flex items-center justify-between">
                            <div>
                                <div className="font-black text-xs tracking-wide">📅 选择教学周</div>
                                <div className="text-[10px] text-[#facc15] font-mono">
                                    当前第 {currentWeek} 周 · {weekRangeText}
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setWeekModalOpen(false)}
                                className="w-6 h-6 bg-white/15 hover:bg-rose-600 text-xs font-black cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <div className="p-3 space-y-2.5">
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => { jumpToTodayAndActiveClass(); setWeekModalOpen(false); }}
                                    className="flex-1 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-black cursor-pointer"
                                >
                                    🎯 回到本周（第{currentWeek}周）
                                </button>
                                <button
                                    type="button"
                                    onClick={() => { selectWeek(0); setWeekModalOpen(false); }}
                                    className={`px-3 py-1.5 rounded-xl border text-xs font-black cursor-pointer ${
                                        effectiveWeek === 0
                                            ? 'bg-indigo-600 border-indigo-600 text-white'
                                            : 'bg-slate-50 border-slate-200 text-slate-600'
                                    }`}
                                >
                                    全周视图
                                </button>
                            </div>

                            <div className="grid grid-cols-4 gap-1.5 max-h-[46vh] overflow-y-auto pr-0.5">
                                {weekSummaryList.map(item => {
                                    const isSel = effectiveWeek === item.week;
                                    return (
                                        <button
                                            key={item.week}
                                            type="button"
                                            onClick={() => { selectWeek(item.week); setWeekModalOpen(false); }}
                                            className={`relative rounded-lg border p-2 text-center transition cursor-pointer ${
                                                isSel
                                                    ? 'bg-[#4f46e5] border-[#4f46e5] text-white shadow-sm'
                                                    : item.isCurrent
                                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                                        : item.count > 0
                                                            ? 'bg-slate-50 border-slate-200 text-slate-800 hover:border-indigo-300'
                                                            : 'bg-slate-50/50 border-slate-200/70 text-slate-400'
                                            }`}
                                        >
                                            {item.isCurrent && (
                                                <span className={`absolute -top-1.5 right-1 px-1 rounded-full text-[8px] font-black ${
                                                    isSel ? 'bg-amber-300 text-slate-900' : 'bg-emerald-500 text-white'
                                                }`}>
                                                    本周
                                                </span>
                                            )}
                                            {item.examCount > 0 && (
                                                <span className="absolute -top-1.5 left-1 px-1 rounded-full bg-rose-600 text-white text-[8px] font-black shadow">
                                                    考{item.examCount}
                                                </span>
                                            )}
                                            <div className="text-xs font-black leading-tight">第{item.week}周</div>
                                            <div className={`text-[9.5px] font-bold mt-0.5 ${isSel ? 'text-white/90' : 'text-slate-500'}`}>
                                                {item.parity} · {item.count}节
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {effectiveWeek > 0 && effectiveWeek !== currentWeek && (
                                <button
                                    type="button"
                                    onClick={() => calibrateCurrentWeek(effectiveWeek)}
                                    className="w-full py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-800 text-[11px] font-black cursor-pointer"
                                >
                                    📌 校准校历：将「第 {effectiveWeek} 周」设为本周
                                </button>
                            )}
                            {ttState.termStartDate && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        setTtState(saveTimetableState({ termStartDate: '', selectedWeek: -1 }));
                                        setWeekModalOpen(false);
                                    }}
                                    className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-[11px] font-bold cursor-pointer"
                                >
                                    ↺ 恢复默认上理校历（9月首个周一为第1周）
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 通关领奖弹窗（期末魔王曲升级为红金 PERFECT CHALLENGE CLEAR!!） */}
            {rewardModal && (
                <div
                    onClick={(e) => { if (e.target === e.currentTarget) setRewardModal(null); }}
                    className="fixed inset-0 z-50 arcade-backdrop flex items-center justify-center p-4"
                >
                    <div className={`reward-pop w-full max-w-[340px] rounded-xl arcade-modal-shell bg-white text-slate-900 overflow-hidden text-center ${
                        rewardModal.maxLife ? 'border-rose-500' : ''
                    }`}>
                        <div className={`py-2.5 px-4 text-white ${
                            rewardModal.maxLife ? 'bg-rose-600' : 'bg-[#4f46e5]'
                        }`}>
                            <div className="text-[11px] font-black tracking-[0.22em] opacity-95">
                                {rewardModal.maxLife ? 'PERFECT CHALLENGE CLEAR!!' : 'CHALLENGE CLEAR!!'}
                            </div>
                            <div className="text-lg font-black italic">
                                {rewardModal.maxLife
                                    ? `SURVIVED · ♥ LIFE ${rewardModal.survivedLife}/${rewardModal.maxLife}`
                                    : 'REWARD GET!'}
                            </div>
                        </div>
                        <div className="p-4 space-y-2.5">
                            <div className="flex items-center justify-center gap-2.5">
                                <CourseJacketArt
                                    course={rewardModal.course}
                                    size="md"
                                    className="w-14 h-14 rounded-lg border border-slate-300 shrink-0"
                                />
                                <div className="text-left min-w-0">
                                    <div className="text-[11px] font-black text-[#db2777]">
                                        {rewardModal.course.challengeType === 'quiz'
                                            ? '🧪 测验课题曲 CLEAR！'
                                            : rewardModal.course.challengeType === 'hw'
                                                ? '📝 作业课题曲 SYNC！'
                                                : 'TRACK CLEAR！'}
                                    </div>
                                    <div className="text-sm font-black truncate">{rewardModal.course.name}</div>
                                </div>
                            </div>
                            <div className="rounded-lg border p-2.5 bg-amber-50 border-amber-300">
                                <div className="text-[10px] font-bold text-amber-700">{rewardModal.course.reward.kind}</div>
                                <div className="text-sm font-black mt-0.5" style={{ color: rewardModal.course.reward.color }}>
                                    ✨ {rewardModal.course.reward.name}
                                </div>
                            </div>
                            {rewardModal.areaCleared && rewardModal.areaReward && (
                                <div className="rounded-lg border p-2.5 bg-pink-50 border-pink-300">
                                    <div className="text-[10px] font-bold text-pink-600">🏆 区域 GOAL 完走大奖！</div>
                                    <div className="text-xs font-black mt-0.5">
                                        🎖️ {rewardModal.areaReward.kind}：{rewardModal.areaReward.name}
                                    </div>
                                </div>
                            )}
                        </div>
                        <div className="px-4 pb-4">
                            <button
                                type="button"
                                onClick={() => setRewardModal(null)}
                                className="w-full py-2.5 rounded-lg flat-btn bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-black cursor-pointer"
                            >
                                已装备到顶部姓名框！
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* 自由添加课程弹窗 */}
            {addOpen && (
                <div
                    onClick={(e) => { if (e.target === e.currentTarget) setAddOpen(false); }}
                    className="fixed inset-0 z-50 arcade-backdrop flex items-center justify-center p-4"
                >
                    <div className="reward-pop w-full max-w-[370px] rounded-xl arcade-modal-shell bg-white text-slate-900 overflow-hidden">
                        <div className="bg-[#10b981] text-white px-4 py-2.5 flex items-center justify-between">
                            <span className="font-black text-xs tracking-wide">＋ 添加自定义课程</span>
                            <button
                                type="button"
                                onClick={() => setAddOpen(false)}
                                className="w-6 h-6 rounded-md bg-white/20 hover:bg-white/30 text-xs font-black cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <form onSubmit={handleAddSubmit} noValidate className="p-4 space-y-2.5 text-xs">
                            <div className="grid grid-cols-2 gap-2">
                                <label className="block">
                                    <span className="font-bold text-slate-600">星期</span>
                                    <select
                                        value={formDay}
                                        onChange={e => setFormDay(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 outline-none"
                                    >
                                        <option value="mon">周一</option>
                                        <option value="tue">周二</option>
                                        <option value="wed">周三</option>
                                        <option value="thu">周四</option>
                                        <option value="fri">周五</option>
                                        <option value="sat">周六</option>
                                        <option value="sun">周日</option>
                                    </select>
                                </label>
                                <label className="block">
                                    <span className="font-bold text-slate-600">节次与时间</span>
                                    <select
                                        value={formSlot}
                                        onChange={e => setFormSlot(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 outline-none"
                                    >
                                        <option value="1-2|08:00-09:25">1-2节 (08:00-09:25)</option>
                                        <option value="3-4|09:45-11:10">3-4节 (09:45-11:10)</option>
                                        <option value="3-5|09:45-11:55">3-5节 (09:45-11:55)</option>
                                        <option value="6-7|13:00-14:25">6-7节 (13:00-14:25)</option>
                                        <option value="8-9|14:45-16:10">8-9节 (14:45-16:10)</option>
                                        <option value="8-10|14:45-16:55">8-10节 (14:45-16:55)</option>
                                        <option value="11-13|18:00-20:10">11-13节 (18:00-20:10)</option>
                                    </select>
                                </label>
                            </div>

                            <div className="grid grid-cols-[1.3fr_1fr] gap-2">
                                <label className="block">
                                    <span className="font-bold text-slate-600">课程名称 *</span>
                                    <input
                                        type="text"
                                        required
                                        maxLength={32}
                                        value={formName}
                                        onChange={e => { setFormName(e.target.value); if (formError) setFormError(''); }}
                                        placeholder="如：复变函数 / 机器学习"
                                        aria-invalid={Boolean(formError)}
                                        className={`mt-1 w-full rounded-xl border px-2.5 py-1.5 font-bold outline-none ${
                                            formError ? 'border-rose-500 bg-rose-50/60 focus:border-rose-600' : 'border-slate-300 focus:border-indigo-500'
                                        }`}
                                    />
                                </label>
                                <label className="block">
                                    <span className="font-bold text-slate-600">教室</span>
                                    <input
                                        type="text"
                                        value={formRoom}
                                        onChange={e => setFormRoom(e.target.value)}
                                        placeholder="一教 205"
                                        className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold outline-none focus:border-indigo-500"
                                    />
                                </label>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <label className="block">
                                    <span className="font-bold text-slate-600">学科曲绘</span>
                                    <select
                                        value={formIcon}
                                        onChange={e => setFormIcon(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 outline-none"
                                    >
                                        <option value="math">数学 (MATH)</option>
                                        <option value="cs">计算机 (CODE)</option>
                                        <option value="ee">电路 (ELEC)</option>
                                        <option value="physics">物理 (PHYS)</option>
                                        <option value="mech">机械 (MECH)</option>
                                        <option value="eng">英语 (LANG)</option>
                                        <option value="lab">实验 (LABS)</option>
                                        <option value="politics">思政 (CIVI)</option>
                                        <option value="art">艺术 (ARTS)</option>
                                        <option value="pe">体育 (SPRT)</option>
                                    </select>
                                </label>
                                <label className="block">
                                    <span className="font-bold text-slate-600">定数难度</span>
                                    <select
                                        value={formTier}
                                        onChange={e => setFormTier(e.target.value)}
                                        className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 outline-none"
                                    >
                                        <option value="REMASTER|14.5|#9333ea">REMASTER 14.5</option>
                                        <option value="MASTER|13.6|#7c3aed">MASTER 13.6</option>
                                        <option value="EXPERT|12.4|#e11d48">EXPERT 12.4</option>
                                        <option value="ADVANCED|10.8|#d97706">ADVANCED 10.8</option>
                                        <option value="BASIC|8.2|#16a34a">BASIC 8.2</option>
                                    </select>
                                </label>
                            </div>

                            <label className="block">
                                <span className="font-bold text-slate-600">本周课题曲状态（作业 / 测验）</span>
                                <select
                                    value={formChallenge}
                                    onChange={e => setFormChallenge(e.target.value)}
                                    className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-1.5 font-bold bg-slate-50 outline-none"
                                >
                                    <option value="none">☕ 无作业无测验（顺风巡航）</option>
                                    <option value="hw">📝 有待交作业（触发作业课题曲）</option>
                                    <option value="quiz">🧪 有随堂测验（触发测验课题曲）</option>
                                    <option value="boss">🔥 期末考试（触发 PERFECT CHALLENGE 魔王曲）</option>
                                </select>
                            </label>

                            {formError && (
                                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-bold text-rose-600">
                                    {formError}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="w-full py-2.5 mt-1 rounded-lg flat-btn bg-[#4f46e5] hover:bg-[#4338ca] text-white font-black text-xs cursor-pointer"
                            >
                                添加到课表轨道并重算区域！
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* 抽象奖励仓库 */}
            {bagOpen && (
                <div
                    onClick={(e) => { if (e.target === e.currentTarget) setBagOpen(false); }}
                    className="fixed inset-0 z-50 arcade-backdrop flex items-center justify-center p-4"
                >
                    <div className="reward-pop w-full max-w-[380px] rounded-xl arcade-modal-shell bg-white text-slate-900 overflow-hidden">
                        <div className="bg-slate-900 text-white px-4 py-2.5 flex items-center justify-between">
                            <div>
                                <div className="font-black text-xs">
                                    🎁 {effectiveWeek === 0 ? '全学期' : `第 ${effectiveWeek} 周`}抽象奖励仓库（{weekPhaseLabel}）
                                </div>
                                <div className="text-[10px] text-slate-300">每周独立奖池轮换 · 点击已解锁项可立即装备</div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBagOpen(false)}
                                className="w-6 h-6 rounded-md bg-white/15 hover:bg-rose-600 text-xs font-black cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-3 space-y-2 max-h-[55vh] overflow-y-auto">
                            {rewardStats.items.map(it => (
                                <button
                                    key={it.id}
                                    type="button"
                                    disabled={!it.ok}
                                    onClick={() => {
                                        if (!it.ok) return;
                                        const patch = it.kind.includes('名牌')
                                            ? { activeTimetablePlate: it.name.split('·')[0].trim() }
                                            : { activeTimetableTitle: it.name };
                                        setTtState(saveTimetableState(patch));
                                        setBagOpen(false);
                                    }}
                                    className={`w-full text-left rounded-xl border p-2 flex items-center justify-between gap-2 transition ${
                                        it.ok
                                            ? 'bg-amber-50 border-amber-300 hover:border-pink-400 cursor-pointer'
                                            : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed'
                                    }`}
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span
                                                className="px-1.5 py-0.5 rounded text-[10px] font-bold text-white"
                                                style={{ background: it.color }}
                                            >
                                                {it.kind}
                                            </span>
                                            <span className="text-xs font-bold truncate">{it.name}</span>
                                        </div>
                                        <div className="text-[10px] opacity-60 mt-0.5">
                                            {it.day} · {it.source}
                                        </div>
                                    </div>
                                    <span className={`shrink-0 text-[11px] font-bold ${it.ok ? 'text-emerald-600' : 'opacity-50'}`}>
                                        {it.ok ? '装备 ✓' : '未解锁'}
                                    </span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* 统一街机风装扮 / 牌子段位 / 同步账号弹窗 */}
            <DressModal
                open={dressOpen}
                onClose={() => setDressOpen(false)}
                b50={b50}
                profile={profile}
                prefs={prefs}
                displayName={displayName}
                onSaveProfile={handleSaveProfile}
                onSavePrefs={handleSavePrefs}
            />
            <ChallengeAndTuneModal
                open={challengeOpen}
                onClose={() => setChallengeOpen(false)}
                b50={b50}
                prefs={prefs}
                equippedPlate={equippedPlate}
                equippedTitle={equippedTitle}
                onSavePrefs={handleSavePrefs}
            />
            <AccountSyncModal
                open={accountOpen}
                onClose={() => setAccountOpen(false)}
                b50={b50}
                isRealTimetable={isRealTimetable}
                examTotalCount={examTotalCount}
                examDiag={report?.exams?.diag || ''}
                examWeeks={weekSummaryList.filter(w => w.examCount > 0).map(w => w.week)}
                onJumpToWeek={(w) => jumpToExamWeek(w)}
                refreshing={refreshing}
                refreshMsg={refreshMsg}
                onRefresh={handleRefreshAll}
                onLogout={handleLogout}
            />
        </div>
    );
}
