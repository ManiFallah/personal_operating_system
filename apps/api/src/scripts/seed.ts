import '../config/env.js';
import { db } from '../config/database.js';
try {
  const owner = await db.user.findFirst();
  if (!owner) throw new Error('Run pnpm owner:setup first.');
  if (await db.task.count({ where: { ownerId: owner.id } }) || await db.goal.count({ where: { ownerId: owner.id } })) throw new Error('Demo seeding only runs in an empty owner workspace.');
  const today = new Date(); today.setUTCHours(8, 0, 0, 0);
  await db.$transaction(async tx => {
    const work = await tx.area.create({ data: { ownerId: owner.id, nameFa: 'ساختن', nameEn: 'Making', color: '#D5F268' } });
    const life = await tx.area.create({ data: { ownerId: owner.id, nameFa: 'زندگی', nameEn: 'Life', color: '#ED785C' } });
    const goal = await tx.goal.create({ data: { ownerId: owner.id, titleFa: 'فضای شخصی‌ام را بسازم', titleEn: 'Build my personal space', description: 'یک جای روشن برای ایده‌ها، کارها و مسیرهای من.', horizon: 'month', areaId: work.id } });
    const first = await tx.task.create({ data: { ownerId: owner.id, titleFa: 'اولین مسیر را مشخص کن', titleEn: 'Define the first direction', status: 'in_progress', priority: 'high', goalId: goal.id, areaId: work.id, scheduledStartAt: today, scheduledEndAt: new Date(today.getTime() + 45 * 60000), reason: 'قدم بعدی روشن باشد.' } });
    await tx.goal.update({ where: { id: goal.id }, data: { nextActionId: first.id } });
    await tx.task.create({ data: { ownerId: owner.id, titleFa: 'طرح اولیه را مرور کن', titleEn: 'Review the first sketch', status: 'done', goalId: goal.id, areaId: work.id, completedAt: new Date() } });
    await tx.task.create({ data: { ownerId: owner.id, titleFa: 'برای ایده‌ی تازه جا باز کن', titleEn: 'Make room for a new idea', status: 'inbox', areaId: life.id } });
    await tx.task.create({ data: { ownerId: owner.id, titleFa: 'یک بازه‌ی بدون حواس‌پرتی انتخاب کن', titleEn: 'Choose an uninterrupted work session', status: 'planned', priority: 'medium', areaId: work.id, deadline: new Date(today.getTime() + 86400000) } });
  });
  console.log('Optional demo content added.');
} catch (error) { console.error(error instanceof Error ? error.message : 'Seed failed.'); process.exitCode = 1; }
finally { await db.$disconnect(); }
