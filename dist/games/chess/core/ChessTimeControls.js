export const TIME_CONTROL_PRESETS = [
    { id: 'unlimited', label: '∞ Без времени', category: 'UNLIMITED', initialMs: 0, incrementMs: 0 },
    { id: '1+0', label: '⚡ Пуля 1+0', category: 'BULLET', initialMs: 60000, incrementMs: 0 },
    { id: '1+1', label: '⚡ Пуля 1+1', category: 'BULLET', initialMs: 60000, incrementMs: 1000 },
    { id: '2+1', label: '⚡ Пуля 2+1', category: 'BULLET', initialMs: 120000, incrementMs: 1000 },
    { id: '3+0', label: '🔥 Блиц 3+0', category: 'BLITZ', initialMs: 180000, incrementMs: 0 },
    { id: '3+2', label: '🔥 Блиц 3+2', category: 'BLITZ', initialMs: 180000, incrementMs: 2000 },
    { id: '5+0', label: '🔥 Блиц 5+0', category: 'BLITZ', initialMs: 300000, incrementMs: 0 },
    { id: '5+3', label: '🔥 Блиц 5+3', category: 'BLITZ', initialMs: 300000, incrementMs: 3000 },
    { id: '10+0', label: '⏱ Рапид 10+0', category: 'RAPID', initialMs: 600000, incrementMs: 0 },
    { id: '10+5', label: '⏱ Рапид 10+5', category: 'RAPID', initialMs: 600000, incrementMs: 5000 },
    { id: '15+10', label: '⏱ Рапид 15+10', category: 'RAPID', initialMs: 900000, incrementMs: 10000 },
    { id: '30+0', label: '🏛 Классика 30+0', category: 'CLASSICAL', initialMs: 1800000, incrementMs: 0 },
    { id: '60+30', label: '🏛 Классика 60+30', category: 'CLASSICAL', initialMs: 3600000, incrementMs: 30000 },
    { id: '90+30', label: '🏛 Классика 90+30', category: 'CLASSICAL', initialMs: 5400000, incrementMs: 30000 },
    { id: 'daily_1d', label: '📅 1 день / ход', category: 'DAILY', initialMs: 86400000, incrementMs: 0, perMoveMs: 86400000 },
    { id: 'daily_3d', label: '📅 3 дня / ход', category: 'DAILY', initialMs: 259200000, incrementMs: 0, perMoveMs: 259200000 },
    { id: 'daily_7d', label: '📅 7 дней / ход', category: 'DAILY', initialMs: 604800000, incrementMs: 0, perMoveMs: 604800000 }
];
export function getTimeControlPreset(id) {
    return TIME_CONTROL_PRESETS.find(p => p.id === id) ?? TIME_CONTROL_PRESETS[0];
}
export function formatClockMs(ms) {
    const safe = Math.max(0, ms);
    if (safe >= 86400000) {
        const days = Math.floor(safe / 86400000);
        const hours = Math.floor((safe % 86400000) / 3600000);
        return `${days}д ${hours}ч`;
    }
    if (safe >= 3600000) {
        const hours = Math.floor(safe / 3600000);
        const mins = Math.floor((safe % 3600000) / 60000);
        return `${hours}ч ${mins.toString().padStart(2, '0')}м`;
    }
    const totalSec = Math.ceil(safe / 1000);
    if (safe < 10000) {
        const sec = Math.floor(safe / 1000);
        const tenths = Math.floor((safe % 1000) / 100);
        return `0:0${sec}.${tenths}`;
    }
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
//# sourceMappingURL=ChessTimeControls.js.map